import React from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/components/ui/form";
import type { ScanResponseDTO } from '../types';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Search } from 'lucide-react';
import { useScanForm } from '../hooks/useScanForm';
import { SCAN_INTENTS, useScanIntentSurvey } from '../hooks/useScanIntentSurvey';
import type { ScannerMode } from '@/lib/reportView';


interface ScanFormProps {
  scannerMode: ScannerMode;
  onScanSuccess: (response: ScanResponseDTO) => void;
  onScanStart: () => void;
  onScanError: (error: Error & { cause?: { code?: string } }) => void;
}

// Function to ensure URL has HTTPS prefix
const ensureHttpsPrefix = (url: string): string => {
  if (!url) return url;
  url = url.trim();
  
  // If URL already has a protocol, return as is
  if (url.startsWith('http://') || url.startsWith('https://')) {
    return url;
  }
  
  // Add https:// prefix
  return `https://${url}`;
};

// Zod schema for form validation following clean architecture principles
const formSchema = z.object({
  url: z.string()
    .min(1, { message: 'URL is required' })
    .max(2048, { message: 'URL is too long (max 2048 characters)' })
    .transform(ensureHttpsPrefix) // Add HTTPS prefix if missing
    .refine(
      (value) => {
        try {
          const url = new URL(value);
          return url.protocol === 'http:' || url.protocol === 'https:';
        } catch {
          return false;
        }
      },
      { message: 'Please enter a valid URL' }
    ),
});

export const ScanForm: React.FC<ScanFormProps> = ({ 
  scannerMode,
  onScanSuccess, 
  onScanStart,
  onScanError 
}: ScanFormProps) => {
  const { visible, intent, chooseIntent, fieldsetRef, requiresAnswer, recordScanSubmission, recordScanSuccess } =
    useScanIntentSurvey(scannerMode);
  const surveyFieldName = React.useId();
  const surveyErrorId = `${surveyFieldName}-error`;
  const [surveyError, setSurveyError] = React.useState(false);

  React.useEffect(() => {
    if (surveyError && visible) fieldsetRef.current?.focus();
  }, [fieldsetRef, surveyError, visible]);
  // Use both React Hook Form for UI validation and useScanForm for API interaction
  const { submitScan, resetForm: resetScanForm } = useScanForm(scannerMode);
  
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      url: '',
    },
    mode: 'onChange', // Validate on change for better user experience
  });



  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    if (requiresAnswer()) {
      setSurveyError(true);
      return;
    }

    const trackSurveyScan = recordScanSubmission();
    onScanStart();
    
    try {
      // URL already has HTTPS prefix added by the transform function in the schema
      const scanResponse = await submitScan(values.url);
      
      // Handle successful scan
      if (scanResponse) {
        if (trackSurveyScan) recordScanSuccess();
        onScanSuccess(scanResponse);
      }
    } catch (error) {
      // Handle errors from the hook
      const typedError = error as Error & { cause?: { code?: string } };
      onScanError(typedError);
    } finally {
      // Reset both form states
      form.reset();
      resetScanForm();
    }
  };

  return (
    <Form {...form}>
      <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <div className="flex flex-col sm:flex-row gap-2">
          <FormField
            control={form.control}
            name="url"
            render={({ field }) => (
              <FormItem className="flex-1">
                <FormControl>
                  <Input 
                    placeholder="example.com" 
                    {...field} 
                    className="h-12 transition-all focus-visible:ring-primary"
                    aria-label="Enter website URL to scan"
                  />
                </FormControl>
                <FormMessage className="text-sm font-medium text-destructive mt-1" />
              </FormItem>
            )}
          />
          <Button 
            type="submit" 
            className="h-12 px-8 transition-all"
            disabled={form.formState.isSubmitting || !form.formState.isValid}
          >
            <Search className="mr-2 h-4 w-4" />
            Scan Now
          </Button>
        </div>
        {visible && (
          <fieldset
            ref={fieldsetRef}
            tabIndex={-1}
            aria-describedby={surveyError ? surveyErrorId : undefined}
            className={`rounded-xl border px-4 pb-4 pt-3 text-left transition-colors ${
              surveyError ? 'border-destructive bg-destructive/5 ring-1 ring-destructive' : 'border-primary/35 bg-primary/5'
            }`}
          >
            <legend className="sr-only">What brought you here today? (Required)</legend>
            <div aria-hidden="true" className="mb-3 flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <span className="text-base font-semibold text-foreground">What brought you here today?</span>
              <span className="text-sm text-muted-foreground">Required</span>
            </div>
            <div className="grid gap-2 sm:flex sm:flex-wrap">
              {SCAN_INTENTS.map(({ id, label }) => (
                <label key={id} className="cursor-pointer">
                  <input
                    type="radio"
                    name={surveyFieldName}
                    value={id}
                    checked={intent === id}
                    required
                    onChange={() => {
                      chooseIntent(id);
                      setSurveyError(false);
                    }}
                    className="peer sr-only"
                  />
                  <span className="flex min-h-9 items-center rounded-md border border-border bg-background px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:border-primary/60 peer-checked:border-primary peer-checked:text-foreground peer-focus-visible:ring-2 peer-focus-visible:ring-ring">
                    {label}
                  </span>
                </label>
              ))}
            </div>
            {surveyError && (
              <p id={surveyErrorId} role="alert" className="mt-3 text-sm font-medium text-destructive">
                Choose an answer to start the scan.
              </p>
            )}
          </fieldset>
        )}
      </form>
    </Form>
  );
};
