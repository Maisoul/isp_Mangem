import React, { useState } from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export default function NetworkNodeForm({ node, onSubmit, onCancel, isLoading }) {
  const [formData, setFormData] = useState(node || {
    node_name: '',
    node_type: 'router',
    location: '',
    ip_address: '',
    status: 'online',
    connected_customers: 0,
    uptime_percentage: 100,
    latitude: 0,
    longitude: 0,
  });

  const handleChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit(formData);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="grid md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="node_name">Node Name *</Label>
          <Input
            id="node_name"
            value={formData.node_name}
            onChange={(e) => handleChange('node_name', e.target.value)}
            required
            placeholder="e.g., Main Router A"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="node_type">Node Type *</Label>
          <Select value={formData.node_type} onValueChange={(v) => handleChange('node_type', v)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="router">Router</SelectItem>
              <SelectItem value="switch">Switch</SelectItem>
              <SelectItem value="access_point">Access Point</SelectItem>
              <SelectItem value="tower">Tower</SelectItem>
              <SelectItem value="fiber_node">Fiber Node</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="location">Location *</Label>
          <Input
            id="location"
            value={formData.location}
            onChange={(e) => handleChange('location', e.target.value)}
            required
            placeholder="Physical location..."
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="ip_address">IP Address</Label>
          <Input
            id="ip_address"
            value={formData.ip_address}
            onChange={(e) => handleChange('ip_address', e.target.value)}
            placeholder="192.168.1.1"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="status">Status</Label>
          <Select value={formData.status} onValueChange={(v) => handleChange('status', v)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="online">Online</SelectItem>
              <SelectItem value="offline">Offline</SelectItem>
              <SelectItem value="maintenance">Maintenance</SelectItem>
              <SelectItem value="warning">Warning</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="connected_customers">Connected Customers</Label>
          <Input
            id="connected_customers"
            type="number"
            value={formData.connected_customers}
            onChange={(e) => handleChange('connected_customers', parseInt(e.target.value))}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="uptime_percentage">Uptime %</Label>
          <Input
            id="uptime_percentage"
            type="number"
            step="0.01"
            min="0"
            max="100"
            value={formData.uptime_percentage}
            onChange={(e) => handleChange('uptime_percentage', parseFloat(e.target.value))}
          />
        </div>
      </div>

      <div className="flex justify-end gap-3 pt-4">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={isLoading} className="nav-gradient">
          {isLoading ? 'Saving...' : node ? 'Update Node' : 'Add Node'}
        </Button>
      </div>
    </form>
  );
}