import React, { useState } from "react";
import { realApi } from "../src/api/apiClient";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "../src/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../src/components/ui/card";
import { Badge } from "../src/components/ui/badge";
import { Input } from "../src/components/ui/input";
import { Label } from "../src/components/ui/label";
import { UserCircle, Plus, Trash2, Shield, AlertTriangle } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "../src/components/ui/dialog";
import { Alert, AlertDescription } from "../src/components/ui/alert";
import { format } from "date-fns";

export default function AdminManagement() {
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [selectedAdmin, setSelectedAdmin] = useState(null);
  const [formData, setFormData] = useState({
    full_name: '',
    email: '',
    role: 'admin'
  });
  
  const queryClient = useQueryClient();

  const { data: admins = [], isLoading } = useQuery({
    queryKey: ['admins'],
    queryFn: () => realApi.entities.Admin.list(),
  });

  const { data: currentUser } = useQuery({
    queryKey: ['currentUser'],
    queryFn: () => realApi.auth.me(),
  });

  const createMutation = useMutation({
    mutationFn: async (data) => {
      // Check if we already have 2 admins
      if (admins.length >= 2) {
        throw new Error('Maximum of 2 admin users allowed. Please delete an existing admin first.');
      }
      
      // Create the admin user
      return await realApi.entities.Admin.create(data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admins'] });
      setShowAddDialog(false);
      setFormData({ full_name: '', email: '', role: 'admin' });
    },
    onError: (error) => {
      alert(error.message);
    }
  });

  const deleteMutation = useMutation({
    mutationFn: async (userId) => {
      // Don't allow deleting the super admin
      const userToDelete = admins.find(a => a.id === userId);
      if (userToDelete?.role === 'super_admin') {
        throw new Error('Cannot delete the super admin account');
      }
      
      return await realApi.entities.Admin.delete(userId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admins'] });
      setShowDeleteDialog(false);
      setSelectedAdmin(null);
    },
    onError: (error) => {
      alert(error.message);
    }
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    createMutation.mutate(formData);
  };

  const handleDelete = () => {
    if (selectedAdmin) {
      deleteMutation.mutate(selectedAdmin.id);
    }
  };

  const isSuperAdmin = currentUser?.role === 'super_admin';
  const canAddAdmin = admins.length < 2;

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 mb-2">Admin User Management</h1>
          <p className="text-slate-600">Manage administrator accounts (Maximum: 2 users)</p>
        </div>
        {canAddAdmin ? (
          <Button 
            onClick={() => setShowAddDialog(true)}
            className="nav-gradient shadow-md hover:shadow-lg"
          >
            <Plus className="w-4 h-4 mr-2" />
            Add Admin
          </Button>
        ) : (
          <Button 
            onClick={() => setShowAddDialog(true)}
            variant="outline"
            className="border-red-300 text-red-600 hover:bg-red-50"
          >
            <AlertTriangle className="w-4 h-4 mr-2" />
            Limit Reached (2/2)
          </Button>
        )}
      </div>

      {!canAddAdmin && (
        <Alert className="bg-yellow-50 border-yellow-200">
          <AlertTriangle className="h-4 w-4 text-yellow-600" />
          <AlertDescription className="text-yellow-800">
            Maximum of 2 admin users reached. Delete an existing admin to add a new one.
          </AlertDescription>
        </Alert>
      )}

      <Card className="border-slate-200">
        <CardHeader className="border-b border-slate-100 bg-slate-50">
          <CardTitle className="text-lg flex items-center gap-2">
            <Shield className="w-5 h-5 text-cyan-600" />
            Administrator Accounts ({admins.length}/2)
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="divide-y divide-slate-100">
            {admins.map((admin) => (
              <div key={admin.id} className="p-6 hover:bg-slate-50 transition-colors">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-4 flex-1">
                    <div className="w-12 h-12 nav-gradient rounded-full flex items-center justify-center shadow-md flex-shrink-0">
                      <span className="text-white font-bold text-lg">
                        {admin.full_name?.[0]?.toUpperCase() || 'A'}
                      </span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3 mb-2">
                        <h3 className="text-lg font-bold text-slate-900">{admin.full_name}</h3>
                        <Badge className={admin.role === 'super_admin' 
                          ? 'bg-purple-100 text-purple-800 border-purple-200' 
                          : 'bg-blue-100 text-blue-800 border-blue-200'
                        }>
                          {admin.role === 'super_admin' ? 'Super Admin' : 'Admin'}
                        </Badge>
                        {admin.email === 'davidmaiso18@gmail.com' && (
                          <Badge className="bg-green-100 text-green-800 border-green-200">
                            Primary Account
                          </Badge>
                        )}
                      </div>
                      <p className="text-slate-600 mb-2">{admin.email}</p>
                      <div className="flex flex-wrap gap-3 text-sm text-slate-500">
                        <span>Created: {format(new Date(admin.created_date), "MMM d, yyyy")}</span>
                        {admin.last_login && (
                          <span>Last login: {format(new Date(admin.last_login), "MMM d, yyyy HH:mm")}</span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div>
                    {admin.role !== 'super_admin' && isSuperAdmin && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setSelectedAdmin(admin);
                          setShowDeleteDialog(true);
                        }}
                        className="text-red-600 hover:text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="w-4 h-4 mr-1" />
                        Delete
                      </Button>
                    )}
                    {admin.role === 'super_admin' && (
                      <Badge variant="outline" className="text-slate-500">
                        Protected
                      </Badge>
                    )}
                  </div>
                </div>
              </div>
            ))}

            {admins.length === 0 && (
              <div className="p-12 text-center">
                <UserCircle className="w-12 h-12 text-slate-400 mx-auto mb-4" />
                <p className="text-slate-500">No admin users found</p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Add Admin Dialog */}
      <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-2xl">Add New Admin User</DialogTitle>
            <DialogDescription>
              {canAddAdmin 
                ? "Create a new administrator account. An invitation email will be sent."
                : "Maximum of 2 admin users allowed. Please delete an existing admin first."
              }
            </DialogDescription>
          </DialogHeader>

          {canAddAdmin ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="full_name">Full Name *</Label>
                <Input
                  id="full_name"
                  value={formData.full_name}
                  onChange={(e) => setFormData({...formData, full_name: e.target.value})}
                  required
                  placeholder="Enter full name"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="email">Email Address *</Label>
                <Input
                  id="email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({...formData, email: e.target.value})}
                  required
                  placeholder="admin@example.com"
                />
                <p className="text-xs text-slate-500">
                  An invitation will be sent to this email
                </p>
              </div>

              <Alert className="bg-blue-50 border-blue-200">
                <Shield className="h-4 w-4 text-blue-600" />
                <AlertDescription className="text-blue-800 text-sm">
                  The new admin will have full access to all system features including customer management, billing, and settings.
                </AlertDescription>
              </Alert>

              <div className="flex justify-end gap-3 pt-4">
                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={() => setShowAddDialog(false)}
                >
                  Cancel
                </Button>
                <Button 
                  type="submit" 
                  disabled={createMutation.isPending}
                  className="nav-gradient"
                >
                  {createMutation.isPending ? 'Creating...' : 'Create Admin'}
                </Button>
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              <Alert className="bg-red-50 border-red-200">
                <AlertTriangle className="h-4 w-4 text-red-600" />
                <AlertDescription className="text-red-800">
                  You have reached the maximum limit of 2 admin users. Delete an existing admin account to add a new one.
                </AlertDescription>
              </Alert>
              <div className="flex justify-end">
                <Button 
                  variant="outline" 
                  onClick={() => setShowAddDialog(false)}
                >
                  Close
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-2xl text-red-600">Delete Admin User</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this administrator account? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>

          {selectedAdmin && (
            <div className="bg-slate-50 rounded-lg p-4 my-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-red-100 rounded-full flex items-center justify-center">
                  <span className="text-red-600 font-bold">
                    {selectedAdmin.full_name?.[0]?.toUpperCase()}
                  </span>
                </div>
                <div>
                  <p className="font-semibold text-slate-900">{selectedAdmin.full_name}</p>
                  <p className="text-sm text-slate-600">{selectedAdmin.email}</p>
                </div>
              </div>
            </div>
          )}

          <Alert className="bg-red-50 border-red-200">
            <AlertTriangle className="h-4 w-4 text-red-600" />
            <AlertDescription className="text-red-800 text-sm">
              <strong>Warning:</strong> This admin will immediately lose all access to the system.
            </AlertDescription>
          </Alert>

          <div className="flex justify-end gap-3 pt-4">
            <Button 
              variant="outline" 
              onClick={() => {
                setShowDeleteDialog(false);
                setSelectedAdmin(null);
              }}
            >
              Cancel
            </Button>
            <Button 
              onClick={handleDelete}
              disabled={deleteMutation.isPending}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              {deleteMutation.isPending ? 'Deleting...' : 'Delete Admin'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}