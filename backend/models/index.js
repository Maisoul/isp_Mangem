/**
 * Models Index
 * Exports all model classes for easy importing
 */

const Customer = require('./Customer');
const BandwidthPlan = require('./BandwidthPlan');
const Invoice = require('./Invoice');
const Payment = require('./Payment');
const Router = require('./Router');
const SMSLog = require('./SMSLog');
const SMSTemplate = require('./SMSTemplate');
const AuditLog = require('./AuditLog');
const AutomationConfig = require('./AutomationConfig');
const Session = require('./Session');

module.exports = {
  Customer,
  BandwidthPlan,
  Invoice,
  Payment,
  Router,
  SMSLog,
  SMSTemplate,
  AuditLog,
  AutomationConfig,
  Session
};
