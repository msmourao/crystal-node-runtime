export interface DiscoverReportRoute {
  folderName: string;
  absolutePath: string;
  relativePath: string;
  route: string;
  controllerPath: string | null;
  hasController: boolean;
}

export interface ReportRoutesOptions {
  rootDir: string;
  suffix?: string;
  controllerFile?: string;
  basePath?: string;
  method?: string | string[];
  methods?: string | string[];
  requireController?: boolean;
  stripReportFromAllSegments?: boolean;
  ignore?: string[];
  onConflict?: (
    route: string,
    previous: DiscoverReportRoute,
    current: DiscoverReportRoute
  ) => void;
  loadController?: (controllerPath: string) => any;
}

export function discoverReportRoutes(
  rootDir: string,
  options?: Omit<ReportRoutesOptions, 'rootDir'>
): DiscoverReportRoute[];

export function mountReportRoutes(
  appOrRouter: any,
  options: ReportRoutesOptions
): DiscoverReportRoute[];

export function createReportRouter(options: ReportRoutesOptions): any;

export function toRoutePath(
  relativeDir: string,
  options?: Partial<ReportRoutesOptions>
): string;

export function stripReportSuffix(name: string, suffix?: string): string;
