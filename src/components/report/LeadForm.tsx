import { useEffect, useRef, useState, type FormEvent } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { BellRing } from 'lucide-react';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';
import {
  LEAD_FIELD_LIMITS,
  leadSubmissionSchema,
  type LeadSubmissionRequestDTO,
} from '@shared/leadSubmission';
import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { submitLeadSubmission } from '@/lib/leadSubmissions';
import { capturePostHogEventWithoutAttribution } from '@/lib/posthogClient';
import type { LeadFormProps } from '@/types/reportTypes';

type LeadFormInput = z.input<typeof leadSubmissionSchema>;
type SubmissionState = 'idle' | 'error' | 'success';
type LeadFormVariant = NonNullable<LeadFormProps['variant']>;

const FORM_COPY: Record<LeadFormVariant, {
  heading: string;
  description: string;
  badge?: string;
  formLabel: string;
  successHeading: string;
  successDescription: string;
  submittingLabel: string;
  submitLabel: string;
}> = {
  'paid-help': {
    heading: 'Need help fixing your security headers?',
    description: "Request help configuring your site's HTTP security headers.",
    formLabel: 'Paid security help request',
    successHeading: 'Your request has been received.',
    successDescription: 'We will contact you about paid security configuration support.',
    submittingLabel: 'Requesting help…',
    submitLabel: 'Request help',
  },
  monitoring: {
    heading: 'Know the moment your security drops.',
    description: 'Stay ahead of security regressions with alerts via email, Slack, or Teams.',
    badge: 'Security monitoring · Early access',
    formLabel: 'Monitoring early access request',
    successHeading: 'You’re on the list.',
    successDescription: 'We’ll contact you when monitoring is ready.',
    submittingLabel: 'Requesting access…',
    submitLabel: 'Request early access',
  },
};

export function LeadForm({
  hash,
  score,
  variant = 'paid-help',
  submit = submitLeadSubmission,
  capture = capturePostHogEventWithoutAttribution,
  onSuccess,
}: LeadFormProps) {
  const [submissionState, setSubmissionState] = useState<SubmissionState>('idle');
  const [showMessage, setShowMessage] = useState(false);
  const submissionInFlight = useRef(false);
  const form = useForm<LeadFormInput, unknown, LeadSubmissionRequestDTO>({
    resolver: zodResolver(leadSubmissionSchema),
    defaultValues: {
      hash,
      name: '',
      email: '',
      message: '',
      website: '',
    },
  });
  const copy = FORM_COPY[variant];
  const isMonitoring = variant === 'monitoring';

  useEffect(() => {
    capture('lead form viewed', { hash, score });
  }, [capture, hash, score]);

  const handleSubmit = async (values: LeadSubmissionRequestDTO) => {
    if (submissionInFlight.current) {
      return;
    }

    submissionInFlight.current = true;
    setSubmissionState('idle');
    let submissionSucceeded = false;

    try {
      await submit(values);
      capture('lead submitted', { hash, score });
      setSubmissionState('success');
      submissionSucceeded = true;
    } catch {
      capture('lead submission failed', { hash, score });
      setSubmissionState('error');
    } finally {
      submissionInFlight.current = false;
    }

    if (submissionSucceeded) {
      try {
        onSuccess?.();
      } catch (error) {
        console.error('Lead form success callback failed:', error);
      }
    }
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    void form.handleSubmit(handleSubmit)(event);
  };

  return (
    <div className={`ph-no-capture ph-mask${isMonitoring ? ' h-full' : ''}`}>
      <div className={isMonitoring
        ? 'flex h-full flex-col overflow-hidden rounded-lg border-2 border-orange-400 bg-gradient-to-br from-orange-50 via-background to-background shadow-xl shadow-orange-200/50 dark:border-orange-600 dark:from-orange-950/30 dark:shadow-none'
        : 'flex flex-col overflow-hidden rounded-md border'}>
        <div className={isMonitoring
          ? 'bg-zinc-950 px-6 py-4 text-white dark:bg-zinc-900'
          : 'bg-muted px-6 py-3'}>
          {copy.badge && (
            <div className="mb-1.5 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-orange-300">
              <BellRing className="size-4" aria-hidden="true" />
              <span>{copy.badge}</span>
            </div>
          )}
          <h2 className={isMonitoring
            ? 'text-2xl font-bold leading-tight'
            : 'text-xl font-semibold'}>
            {copy.heading}
          </h2>
        </div>
        <div className={isMonitoring
          ? 'flex-grow p-5 sm:p-6'
          : 'flex-grow p-4 sm:p-5'}>
          {submissionState === 'success' ? (
            <div role="status" className="space-y-2">
              <p className="font-medium">{copy.successHeading}</p>
              <p className="text-muted-foreground text-sm">
                {copy.successDescription}
              </p>
            </div>
          ) : (
            <>
              <p className="text-muted-foreground mb-3 text-sm">
                {copy.description}
              </p>
              <Form {...form}>
                <form
                  aria-label={copy.formLabel}
                  className={isMonitoring ? 'space-y-4' : 'space-y-3'}
                  onSubmit={onSubmit}
                >
                  <input type="hidden" {...form.register('hash')} />
                  <input type="hidden" {...form.register('website')} />

                  <div
                    data-testid="lead-identity-fields"
                    className="grid gap-3 md:grid-cols-2"
                  >
                    <FormField
                      control={form.control}
                      name="name"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Name</FormLabel>
                          <FormControl>
                            <Input
                              autoComplete="name"
                              maxLength={LEAD_FIELD_LIMITS.name}
                              aria-required="true"
                              className={isMonitoring ? 'bg-white dark:bg-zinc-950/50' : undefined}
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="email"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Email</FormLabel>
                          <FormControl>
                            <Input
                              type="email"
                              autoComplete="email"
                              maxLength={LEAD_FIELD_LIMITS.email}
                              aria-required="true"
                              className={isMonitoring ? 'bg-white dark:bg-zinc-950/50' : undefined}
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  {!isMonitoring && (
                    <>
                      <label className="flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          className="size-4"
                          checked={showMessage}
                          onChange={(event) => {
                            const checked = event.target.checked;
                            setShowMessage(checked);
                            if (!checked) {
                              form.setValue('message', '', {
                                shouldDirty: true,
                                shouldValidate: true,
                              });
                            }
                          }}
                        />
                        <span>Add custom message</span>
                      </label>

                      {showMessage && (
                        <FormField
                          control={form.control}
                          name="message"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Message</FormLabel>
                              <FormControl>
                                <Textarea
                                  maxLength={LEAD_FIELD_LIMITS.message}
                                  placeholder="What would you like help with?"
                                  {...field}
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      )}
                    </>
                  )}

                  {submissionState === 'error' && (
                    <p role="alert" className="text-destructive text-sm">
                      We could not submit your request. Please try again.
                    </p>
                  )}

                  <Button
                    type="submit"
                    disabled={form.formState.isSubmitting}
                    className={isMonitoring
                      ? 'h-11 w-full bg-orange-700 text-base font-semibold text-white shadow-md hover:bg-orange-800 focus-visible:ring-orange-500'
                      : undefined}
                  >
                    {form.formState.isSubmitting
                      ? copy.submittingLabel
                      : submissionState === 'error'
                        ? 'Try again'
                        : copy.submitLabel}
                  </Button>
                </form>
              </Form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
