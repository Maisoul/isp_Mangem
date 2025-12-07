import React, { useState } from "react";
import { realApi } from "@/api/apiClient";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Settings, Zap, MessageSquare, DollarSign, Wifi, RefreshCw } from "lucide-react";
import { format } from "date-fns";

export default function Automation() {
  const queryClient = useQueryClient();

  const { data: configs = [] } = useQuery({
    queryKey: ['automationConfigs'],
    queryFn: () => realApi.entities.AutomationConfig.list(),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => realApi.entities.AutomationConfig.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['automationConfigs'] });
    },
  });

  const createDefaultConfigsMutation = useMutation({
    mutationFn: async () => {
      const defaultConfigs = [
        {
          config_name: 'Billing Automation',
          config_type: 'billing',
          enabled: true,
          settings: {
            invoice_generation_days_before: 7,
            auto_suspend_enabled: true,
            auto_reinstate_on_payment: true,
            grace_period_days: 3,
          }
        },
        {
          config_name: 'SMS Reminder Schedule',
          config_type: 'sms_reminder',
          enabled: true,
          settings: {
            reminder_schedule_days: [7, 3, 0],
            sms_rate_limit_per_hour: 100,
          }
        },
        {
          config_name: 'Router Sync',
          config_type: 'router_sync',
          enabled: true,
          settings: {
            router_sync_interval_minutes: 15,
          }
        },
      ];

      for (const config of defaultConfigs) {
        await realApi.entities.AutomationConfig.create(config);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['automationConfigs'] });
    },
  });

  const handleToggle = (config) => {
    updateMutation.mutate({
      id: config.id,
      data: { enabled: !config.enabled }
    });
  };

  const handleSettingChange = (config, settingKey, value) => {
    const newSettings = { ...config.settings, [settingKey]: value };
    updateMutation.mutate({
      id: config.id,
      data: { settings: newSettings }
    });
  };

  const configIcons = {
    billing: <DollarSign className="w-5 h-5" />,
    sms_reminder: <MessageSquare className="w-5 h-5" />,
    suspension: <Wifi className="w-5 h-5" />,
    payment_gateway: <DollarSign className="w-5 h-5" />,
    router_sync: <RefreshCw className="w-5 h-5" />,
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 mb-2">Automation Settings</h1>
          <p className="text-slate-600">Configure automated workflows and schedules</p>
        </div>
        {configs.length === 0 && (
          <Button 
            onClick={() => createDefaultConfigsMutation.mutate()}
            disabled={createDefaultConfigsMutation.isPending}
            className="nav-gradient"
          >
            <Settings className="w-4 h-4 mr-2" />
            Create Default Configs
          </Button>
        )}
      </div>

      <div className="grid gap-6">
        {configs.map((config) => (
          <Card key={config.id} className="card-hover border-slate-200">
            <CardHeader className="border-b border-slate-100">
              <div className="flex justify-between items-start">
                <div className="flex items-center gap-3">
                  <div className={`p-3 ${config.enabled ? 'nav-gradient' : 'bg-slate-200'} rounded-xl`}>
                    {configIcons[config.config_type] || <Settings className="w-5 h-5" />}
                  </div>
                  <div>
                    <CardTitle className="text-xl">{config.config_name}</CardTitle>
                    <Badge variant="outline" className="mt-1 capitalize">
                      {config.config_type.replace('_', ' ')}
                    </Badge>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Label htmlFor={`toggle-${config.id}`} className="text-sm font-medium">
                    {config.enabled ? 'Enabled' : 'Disabled'}
                  </Label>
                  <Switch
                    id={`toggle-${config.id}`}
                    checked={config.enabled}
                    onCheckedChange={() => handleToggle(config)}
                  />
                </div>
              </div>
            </CardHeader>

            <CardContent className="pt-6">
              {config.config_type === 'billing' && config.settings && (
                <div className="grid md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label htmlFor={`invoice-days-${config.id}`}>
                      Invoice Generation (Days Before Due)
                    </Label>
                    <Input
                      id={`invoice-days-${config.id}`}
                      type="number"
                      value={config.settings.invoice_generation_days_before || 7}
                      onChange={(e) => handleSettingChange(config, 'invoice_generation_days_before', parseInt(e.target.value))}
                      disabled={!config.enabled}
                    />
                    <p className="text-xs text-slate-500">
                      Generate invoices X days before the due date
                    </p>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor={`grace-${config.id}`}>
                      Grace Period (Days)
                    </Label>
                    <Input
                      id={`grace-${config.id}`}
                      type="number"
                      value={config.settings.grace_period_days || 3}
                      onChange={(e) => handleSettingChange(config, 'grace_period_days', parseInt(e.target.value))}
                      disabled={!config.enabled}
                    />
                    <p className="text-xs text-slate-500">
                      Days after due date before auto-suspension
                    </p>
                  </div>

                  <div className="flex items-center justify-between p-4 bg-slate-50 rounded-lg">
                    <Label htmlFor={`auto-suspend-${config.id}`}>Auto-Suspend on Non-Payment</Label>
                    <Switch
                      id={`auto-suspend-${config.id}`}
                      checked={config.settings.auto_suspend_enabled}
                      onCheckedChange={(checked) => handleSettingChange(config, 'auto_suspend_enabled', checked)}
                      disabled={!config.enabled}
                    />
                  </div>

                  <div className="flex items-center justify-between p-4 bg-slate-50 rounded-lg">
                    <Label htmlFor={`auto-reinstate-${config.id}`}>Auto-Reinstate on Payment</Label>
                    <Switch
                      id={`auto-reinstate-${config.id}`}
                      checked={config.settings.auto_reinstate_on_payment}
                      onCheckedChange={(checked) => handleSettingChange(config, 'auto_reinstate_on_payment', checked)}
                      disabled={!config.enabled}
                    />
                  </div>
                </div>
              )}

              {config.config_type === 'sms_reminder' && config.settings && (
                <div className="space-y-6">
                  <div className="space-y-2">
                    <Label>Reminder Schedule</Label>
                    <div className="flex gap-2 flex-wrap">
                      {[7, 5, 3, 1, 0, -1, -3].map((day) => {
                        const isActive = config.settings.reminder_schedule_days?.includes(day);
                        return (
                          <Badge
                            key={day}
                            className={`cursor-pointer ${
                              isActive 
                                ? 'bg-cyan-500 text-white hover:bg-cyan-600' 
                                : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                            }`}
                            onClick={() => {
                              if (!config.enabled) return;
                              const current = config.settings.reminder_schedule_days || [];
                              const updated = isActive
                                ? current.filter(d => d !== day)
                                : [...current, day].sort((a, b) => b - a);
                              handleSettingChange(config, 'reminder_schedule_days', updated);
                            }}
                          >
                            {day > 0 ? `${day} days before` : day === 0 ? 'Due date' : `${Math.abs(day)} days overdue`}
                          </Badge>
                        );
                      })}
                    </div>
                    <p className="text-xs text-slate-500">
                      Click to toggle reminder days (negative = overdue)
                    </p>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor={`rate-limit-${config.id}`}>
                      Rate Limit (SMS per Hour)
                    </Label>
                    <Input
                      id={`rate-limit-${config.id}`}
                      type="number"
                      value={config.settings.sms_rate_limit_per_hour || 100}
                      onChange={(e) => handleSettingChange(config, 'sms_rate_limit_per_hour', parseInt(e.target.value))}
                      disabled={!config.enabled}
                    />
                    <p className="text-xs text-slate-500">
                      Maximum SMS messages sent per hour
                    </p>
                  </div>
                </div>
              )}

              {config.config_type === 'router_sync' && config.settings && (
                <div className="space-y-2">
                  <Label htmlFor={`sync-interval-${config.id}`}>
                    Sync Interval (Minutes)
                  </Label>
                  <Input
                    id={`sync-interval-${config.id}`}
                    type="number"
                    value={config.settings.router_sync_interval_minutes || 15}
                    onChange={(e) => handleSettingChange(config, 'router_sync_interval_minutes', parseInt(e.target.value))}
                    disabled={!config.enabled}
                  />
                  <p className="text-xs text-slate-500">
                    How often to sync with MikroTik routers
                  </p>
                </div>
              )}

              {config.last_run && (
                <div className="mt-6 pt-6 border-t border-slate-100">
                  <p className="text-sm text-slate-600">
                    Last run: {format(new Date(config.last_run), "MMM d, yyyy HH:mm")}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        ))}

        {configs.length === 0 && (
          <Card className="border-dashed border-2 border-slate-300">
            <CardContent className="p-12 text-center">
              <Zap className="w-12 h-12 text-slate-400 mx-auto mb-4" />
              <p className="text-slate-600 mb-4">No automation configs found</p>
              <p className="text-sm text-slate-500 mb-6">
                Click the button above to create default automation configurations
              </p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}