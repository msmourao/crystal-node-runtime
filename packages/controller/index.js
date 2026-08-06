'use strict';

const reportControllerRuntime = require('./lib/report-controller-runtime.js');
const reportControllerDotnetrequestRuntime = require('./lib/report-controller-dotnetrequest-runtime.js');

module.exports = {
  reportController: reportControllerRuntime,
  reportControllerDotnetrequest: reportControllerDotnetrequestRuntime,
  buildReportModel: reportControllerRuntime.buildReportModel,
  buildDotnetrequestReportModel: reportControllerDotnetrequestRuntime.buildReportModel
};
