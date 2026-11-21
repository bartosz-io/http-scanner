import { D1ScanHistoryRepository } from '../repositories/D1ScanHistoryRepository';
import { FetchScanHistoryUseCase } from '../../usecases/FetchScanHistoryUseCase';
import { D1ReportRepository } from '../repositories/D1ReportRepository';
import { D1LeadRepository } from '../repositories/D1LeadRepository';
import { R2ImageRepository } from '../repositories/R2ImageRepository';
import { D1StatsRepository } from '../repositories/D1StatsRepository';
import { FetchHttpService } from '../services/FetchHttpService';
import { HeaderAnalyzerService } from '../services/HeaderAnalyzerService';
import { ScoreNormalizerService } from '../services/ScoreNormalizerService';
import { ImageService } from '../services/ShareImageService';
import { FileConfigurationService } from '../services/FileConfigurationService';
import { ScanController } from '../controllers/ScanController';
import { ReportController } from '../controllers/ReportController';
import { DeleteReportController } from '../controllers/DeleteReportController';
import { AdminStatsController } from '../controllers/AdminStatsController';
import { ReportsController } from '../controllers/ReportsController';
import { ReportShellController } from '../controllers/ReportShellController';
import { LeadController } from '../controllers/LeadController';
import { ScanUrlUseCase } from '../../usecases/ScanUrlUseCase';
import { FetchReportUseCase } from '../../usecases/FetchReportUseCase';
import { FetchReportShellUseCase } from '../../usecases/FetchReportShellUseCase';
import { DeleteReportUseCase } from '../../usecases/DeleteReportUseCase';
import { FetchStatsUseCase } from '../../usecases/FetchStatsUseCase';
import { FetchReportsUseCase } from '../../usecases/FetchReportsUseCase';
import { SubmitLeadUseCase } from '../../usecases/SubmitLeadUseCase';
import { ReportRepository } from '../../interfaces/repositories/ReportRepository';
import { ImageRepository } from '../../interfaces/repositories/ImageRepository';
import { StatsRepository } from '../../interfaces/repositories/StatsRepository';
import { createPostHogClient } from '../../lib/posthog';
import { PostHog } from 'posthog-node';
import { CloudflareReportShellGateway } from '../gateways/CloudflareReportShellGateway';
import type { ReportShellGateway } from '../../interfaces/gateways/ReportShellGateway';
import { CloudflareLeadNotificationService } from '../services/CloudflareLeadNotificationService';

/**
 * Factory class for creating application dependencies
 * This centralizes dependency creation and wiring, making it easier to manage
 * and maintain the application's dependency graph.
 */
export class DependencyFactory {
  static createScanHistoryUseCase(env: Pick<Env, 'DB'>): FetchScanHistoryUseCase {
    return new FetchScanHistoryUseCase(new D1ScanHistoryRepository(env.DB));
  }

  /**
   * Create a repository for reports
   * @param db The D1 database instance
   * @returns A repository implementation
   */
  static createReportRepository(db: D1Database): ReportRepository {
    return new D1ReportRepository(db);
  }
  
  /**
   * Create a repository for images
   * @param r2Bucket The R2 bucket instance
   * @returns An image repository implementation
   */
  static createImageRepository(env: Pick<Env, 'IMAGES'>): ImageRepository {
    return new R2ImageRepository(env.IMAGES);
  }

  /**
   * Create all dependencies needed for the scan endpoint
   * @param env The environment bindings
   * @returns A configured ScanController
   */
  static createScanController(env: {
    DB: D1Database;
    IMAGES: R2Bucket;
    CDN_DOMAIN: string;
    POSTHOG_PROJECT_TOKEN?: string;
    POSTHOG_HOST?: string;
  }): ScanController {
    // Create repositories and services
    const reportRepository = this.createReportRepository(env.DB);
    const httpService = new FetchHttpService();
    const scoreNormalizer = new ScoreNormalizerService();
    const configService = new FileConfigurationService();
    const headerAnalyzerService = new HeaderAnalyzerService(scoreNormalizer, configService);
    const imageService = new ImageService(this.createImageRepository(env));

    // Create use case
    const scanUrlUseCase = new ScanUrlUseCase(
      headerAnalyzerService,
      httpService,
      imageService,
      reportRepository
    );

    const posthog: PostHog | undefined =
      env.POSTHOG_PROJECT_TOKEN && env.POSTHOG_HOST
        ? createPostHogClient(env.POSTHOG_PROJECT_TOKEN, env.POSTHOG_HOST)
        : undefined;

    // Create and return controller
    return new ScanController(scanUrlUseCase, env.CDN_DOMAIN, posthog);
  }

  /**
   * Create all dependencies needed for the fetch report endpoint
   * @param env The environment bindings
   * @returns A configured ReportController
   */
  static createReportController(env: {
    DB: D1Database;
    CDN_DOMAIN: string;
  }): ReportController {
    // Create repository
    const reportRepository = this.createReportRepository(env.DB);

    // Create use case
    const fetchReportUseCase = new FetchReportUseCase(reportRepository);

    // Create and return controller
    return new ReportController(fetchReportUseCase);
  }

  /**
   * Create the hosting adapter used to load the static report shell.
   */
  static createReportShellGateway(assets: Pick<Fetcher, 'fetch'>): ReportShellGateway {
    return new CloudflareReportShellGateway(assets);
  }

  /**
   * Create all dependencies needed for the dynamic report shell endpoint.
   */
  static createReportShellController(env: Pick<Env, 'ASSETS'>): ReportShellController {
    const reportShellGateway = this.createReportShellGateway(env.ASSETS);
    const fetchReportShellUseCase = new FetchReportShellUseCase(reportShellGateway);

    return new ReportShellController(fetchReportShellUseCase);
  }

  /**
   * Create all dependencies needed for the lead submission endpoint.
   */
  static createLeadController(
    env: Pick<
      Env,
      'DB' | 'EMAIL' | 'CDN_DOMAIN' | 'LEAD_NOTIFICATION_TO' | 'LEAD_NOTIFICATION_FROM'
    >
  ): LeadController {
    const reportRepository = this.createReportRepository(env.DB);
    const leadRepository = new D1LeadRepository(env.DB);
    const notificationService = new CloudflareLeadNotificationService(env.EMAIL, {
      to: env.LEAD_NOTIFICATION_TO,
      from: env.LEAD_NOTIFICATION_FROM,
      fromName: 'HTTP Scanner',
    });
    const submitLeadUseCase = new SubmitLeadUseCase(
      reportRepository,
      leadRepository,
      notificationService,
      `https://${env.CDN_DOMAIN}`
    );

    return new LeadController(submitLeadUseCase);
  }
  
  /**
   * Create all dependencies needed for the delete report endpoint
   * @param env The environment bindings
   * @returns A configured DeleteReportController
   */
  static createDeleteReportController(env: {
    DB: D1Database;
    IMAGES: R2Bucket;
    POSTHOG_PROJECT_TOKEN?: string;
    POSTHOG_HOST?: string;
  }): DeleteReportController {
    // Create repositories
    const reportRepository = this.createReportRepository(env.DB);
    const imageRepository = this.createImageRepository(env);

    // Create use case
    const deleteReportUseCase = new DeleteReportUseCase(
      reportRepository,
      imageRepository
    );

    const posthog: PostHog | undefined =
      env.POSTHOG_PROJECT_TOKEN && env.POSTHOG_HOST
        ? createPostHogClient(env.POSTHOG_PROJECT_TOKEN, env.POSTHOG_HOST)
        : undefined;

    // Create and return controller
    return new DeleteReportController(deleteReportUseCase, posthog);
  }

  /**
   * Create a repository for statistics
   * @param db The D1 database instance
   * @returns A stats repository implementation
   */
  static createStatsRepository(db: D1Database): StatsRepository {
    return new D1StatsRepository(db);
  }

  /**
   * Create all dependencies needed for the admin stats endpoint
   * @param env The environment bindings
   * @returns A configured AdminStatsController
   */
  static createAdminStatsController(env: {
    DB: D1Database;
  }): AdminStatsController {
    // Create repository
    const statsRepository = this.createStatsRepository(env.DB);
    
    // Create use case
    const fetchStatsUseCase = new FetchStatsUseCase(statsRepository);
    
    // Create and return controller
    return new AdminStatsController(fetchStatsUseCase);
  }

  /**
   * Create all dependencies needed for the paginated reports endpoint
   * @param env The environment bindings
   * @returns A configured ReportsController
   */
  static createReportsController(env: {
    DB: D1Database;
    CDN_DOMAIN: string;
  }): ReportsController {
    // Create repository
    const reportRepository = this.createReportRepository(env.DB);
    
    // Create use case
    const fetchReportsUseCase = new FetchReportsUseCase(reportRepository);
    
    // Create and return controller
    return new ReportsController(fetchReportsUseCase, env.CDN_DOMAIN);
  }
}
