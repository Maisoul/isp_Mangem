import React, { useState } from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { X } from "lucide-react";

export default function ServicePlanForm({ plan, onSubmit, onCancel, isLoading }) {
  const [formData, setFormData] = useState(plan || {
    plan_name: '',
    download_speed: 0,
    upload_speed: 0,
    monthly_price: 0,
    setup_fee: 0,
    data_limit: 'Unlimited',
    features: [],
    status: 'active',
    description: '',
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
    onSubmit(formData);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="grid md:grid-cols-2 gap-4">
        <div className="space-y-2 md:col-span-2">
          <Label htmlFor="plan_name">Plan Name *</Label>
          <Input
            id="plan_name"
            value={formData.plan_name}
            onChange={(e) => handleChange('plan_name', e.target.value)}
            required
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="download_speed">Download Speed (Mbps) *</Label>
          <Input
            id="download_speed"
            type="number"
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
            value={formData.upload_speed}
            onChange={(e) => handleChange('upload_speed', parseFloat(e.target.value))}
            required
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="monthly_price">Monthly Price *</Label>
          <Input
            id="monthly_price"
            type="number"
            step="0.01"
            value={formData.monthly_price}
            onChange={(e) => handleChange('monthly_price', parseFloat(e.target.value))}
            required
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="setup_fee">Setup Fee</Label>
          <Input
            id="setup_fee"
            type="number"
            step="0.01"
            value={formData.setup_fee}
            onChange={(e) => handleChange('setup_fee', parseFloat(e.target.value))}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="data_limit">Data Limit</Label>
          <Input
            id="data_limit"
            value={formData.data_limit}
            onChange={(e) => handleChange('data_limit', e.target.value)}
            placeholder="e.g., Unlimited, 500GB"
          />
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
        <Label htmlFor="description">Description</Label>
        <Textarea
          id="description"
          value={formData.description}
          onChange={(e) => handleChange('description', e.target.value)}
          rows={2}
        />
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

      <div className="flex justify-end gap-3 pt-4">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={isLoading} className="nav-gradient">
          {isLoading ? 'Saving...' : plan ? 'Update Plan' : 'Add Plan'}
        </Button>
      </div>
    </form>
  );
}