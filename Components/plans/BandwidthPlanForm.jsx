import React, { useState } from 'react';
import { Button } from "../../src/components/ui/button";
import { Input } from "../../src/components/ui/input";
import { Label } from "../../src/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../src/components/ui/select";
import { Textarea } from "../../src/components/ui/textarea";
import { X } from "lucide-react";

export default function BandwidthPlanForm({ plan, onSubmit, onCancel, isLoading }) {
  const [formData, setFormData] = useState(plan || {
    name: '',
    plan_code: '',
    download_speed: 0,
    upload_speed: 0,
    download_burst_mbps: 0,
    upload_burst_mbps: 0,
    burst_threshold_mbps: 0,
    burst_time_seconds: 10,
    monthly_price: 0,
    setup_fee: 0,
    data_limit: 0,
    billing_cycle: 'monthly',
    mikrotik_queue_type: 'simple_queue',
    priority: 8,
    status: 'active',
    features: [],
    description: ''
  });

  const [newFeature, setNewFeature] = useState('');

  const handleChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const addFeature = () => {
    if (newFeature.trim()) {
      setFormData(prev => ({
        ...prev,
        features: [...(prev.features || []), newFeature.trim()]
      }));
      setNewFeature('');
    }
  };

  const removeFeature = (index) => {
    setFormData(prev => ({
      ...prev,
      features: prev.features.filter((_, i) => i !== index)
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    console.log('Form submitted with data:', formData);
    onSubmit(formData);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="grid md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="name">Plan Name *</Label>
          <Input
            id="name"
            value={formData.name}
            onChange={(e) => handleChange('name', e.target.value)}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="plan_code">Plan Code</Label>
          <Input
            id="plan_code"
            value={formData.plan_code}
            onChange={(e) => handleChange('plan_code', e.target.value)}
            placeholder="e.g., 30mbs"
          />
        </div>
      </div>

      <div className="border-t pt-4">
        <h4 className="font-semibold mb-4">Speed Configuration</h4>
        <div className="grid md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="download_speed">Download Speed (Mbps) *</Label>
            <Input
              id="download_speed"
              type="number"
              step="0.1"
              value={formData.download_speed}
              onChange={(e) => handleChange('download_speed', parseFloat(e.target.value))}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="upload_speed">Upload Speed (Mbps) *</Label>
            <Input
              id="upload_speed"
              type="number"
              step="0.1"
              value={formData.upload_speed}
              onChange={(e) => handleChange('upload_speed', parseFloat(e.target.value))}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="download_burst_mbps">Download Burst (Mbps)</Label>
            <Input
              id="download_burst_mbps"
              type="number"
              step="0.1"
              value={formData.download_burst_mbps}
              onChange={(e) => handleChange('download_burst_mbps', parseFloat(e.target.value))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="upload_burst_mbps">Upload Burst (Mbps)</Label>
            <Input
              id="upload_burst_mbps"
              type="number"
              step="0.1"
              value={formData.upload_burst_mbps}
              onChange={(e) => handleChange('upload_burst_mbps', parseFloat(e.target.value))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="burst_time_seconds">Burst Time (seconds)</Label>
            <Input
              id="burst_time_seconds"
              type="number"
              value={formData.burst_time_seconds}
              onChange={(e) => handleChange('burst_time_seconds', parseInt(e.target.value))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="priority">Queue Priority (1-8)</Label>
            <Input
              id="priority"
              type="number"
              min="1"
              max="8"
              value={formData.priority}
              onChange={(e) => handleChange('priority', parseInt(e.target.value))}
            />
          </div>
        </div>
      </div>

      <div className="border-t pt-4">
        <h4 className="font-semibold mb-4">Pricing & Billing</h4>
        <div className="grid md:grid-cols-3 gap-4">
          <div className="space-y-2">
            <Label htmlFor="monthly_price">Monthly Price (Ksh.) *</Label>
            <Input
              id="monthly_price"
              type="number"
              step="1"
              value={formData.monthly_price}
              onChange={(e) => handleChange('monthly_price', parseFloat(e.target.value))}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="setup_fee">Setup Fee (Ksh.)</Label>
            <Input
              id="setup_fee"
              type="number"
              step="1"
              value={formData.setup_fee}
              onChange={(e) => handleChange('setup_fee', parseFloat(e.target.value))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="billing_cycle">Billing Cycle</Label>
            <Select value={formData.billing_cycle} onValueChange={(v) => handleChange('billing_cycle', v)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="monthly">Monthly</SelectItem>
                <SelectItem value="quarterly">Quarterly</SelectItem>
                <SelectItem value="annually">Annually</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      <div className="grid md:grid-cols-3 gap-4">
        <div className="space-y-2">
          <Label htmlFor="data_limit">Data Cap (GB, 0=Unlimited)</Label>
          <Input
            id="data_limit"
            type="number"
            value={formData.data_limit}
            onChange={(e) => handleChange('data_limit', parseInt(e.target.value))}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="mikrotik_queue_type">MikroTik Queue Type</Label>
          <Select value={formData.mikrotik_queue_type} onValueChange={(v) => handleChange('mikrotik_queue_type', v)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="simple_queue">Simple Queue</SelectItem>
              <SelectItem value="queue_tree">Queue Tree</SelectItem>
              <SelectItem value="pcq">PCQ</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="status">Status</Label>
          <Select value={formData.status} onValueChange={(v) => handleChange('status', v)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="discontinued">Discontinued</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-2">
        <Label>Features</Label>
        <div className="flex gap-2">
          <Input
            value={newFeature}
            onChange={(e) => setNewFeature(e.target.value)}
            placeholder="Add a feature..."
            onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addFeature())}
          />
          <Button type="button" onClick={addFeature}>Add</Button>
        </div>
        <div className="flex flex-wrap gap-2 mt-2">
          {formData.features?.map((feature, idx) => (
            <div key={idx} className="flex items-center gap-1 bg-slate-100 px-3 py-1 rounded-full">
              <span className="text-sm">{feature}</span>
              <button type="button" onClick={() => removeFeature(idx)}>
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="flex justify-end gap-3 pt-4 border-t">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={isLoading} className="nav-gradient">
          {isLoading ? 'Saving...' : plan ? 'Update Plan' : 'Create Plan'}
        </Button>
      </div>
    </form>
  );
}
