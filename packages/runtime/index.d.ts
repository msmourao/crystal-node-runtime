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

export const crystalFunctionsRuntime: any;
export const reportController: any;
export const reportControllerDotnetrequest: any;
export const reportEngineDevbox: any;
export const reportEnginePuppeteer: any;
export const reportEngineWkhtmltopdf: any;
export const reportEngineWeasyprint: any;
export const pdfChromeSuppress: any;
export const reportRoutes: any;
export const crystalControllerRuntime: any;

export function buildReportModel(...args: any[]): any;
export function buildDotnetrequestReportModel(...args: any[]): any;
export function createCrystalFunctionsRuntime(...args: any[]): any;
export function renderReportPdf(...args: any[]): Promise<any>;
