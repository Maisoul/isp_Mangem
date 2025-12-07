import React from "react";
import { Link, useLocation } from "react-router-dom";
import { createPageUrl } from "./src/lib/utils";
import { realApi } from "./src/api/apiClient";
import {
  LayoutDashboard,
  Users,
  FileText,
  DollarSign,
  Activity,
  Settings,
  Wifi,
  MessageSquare,
  Upload,
  UserCircle,
  LogOut,
  Shield,
  Network,
  BookOpen,
  HelpCircle,
  BarChart3,
  UserCheck,
  Package,
  Receipt,
  CreditCard,
  TrendingDown,
  Mail,
  Megaphone,
  Router,
  HardDrive,
  ChevronDown,
  ChevronRight
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
  SidebarProvider,
  SidebarTrigger,
} from "./src/components/ui/sidebar";
import { Badge } from "./src/components/ui/badge";

export default function Layout({ children, currentPageName, apiClient = realApi }) {
  const location = useLocation();
  const [user, setUser] = React.useState(null);
  const [overdueCount, setOverdueCount] = React.useState(0);
  const [expandedGroups, setExpandedGroups] = React.useState({
    users: true,
    finance: true,
    communication: true,
    devices: true
  });

  React.useEffect(() => {
    apiClient.auth.me().then(user => {
      setUser(user);
      apiClient.entities.Invoice.filter({ status: 'overdue' })
        .then(invoices => setOverdueCount(invoices.length))
        .catch(() => {});
    }).catch(() => {
      apiClient.auth.redirectToLogin();
    });
  }, [apiClient]);

  const toggleGroup = (groupName) => {
    setExpandedGroups(prev => ({
      ...prev,
      [groupName]: !prev[groupName]
    }));
  };

  const navigationGroups = [
    {
      title: "Main",
      items: [
        { title: "Dashboard", url: createPageUrl("Dashboard"), icon: LayoutDashboard }
      ]
    },
    {
      title: "Users",
      key: "users",
      icon: Users,
      items: [
        { title: "Active Users", url: createPageUrl("ActiveUsers"), icon: UserCheck },
        { title: "Users", url: createPageUrl("Users"), icon: Users },
        { title: "Tickets", url: createPageUrl("Tickets"), icon: HelpCircle },
        { title: "Leads", url: createPageUrl("Leads"), icon: TrendingDown }
      ]
    },
    {
      title: "Finance",
      key: "finance",
      icon: DollarSign,
      items: [
        { title: "Packages", url: createPageUrl("Packages"), icon: Package },
        { title: "Payments", url: createPageUrl("Payments"), icon: CreditCard },
        { title: "Vouchers", url: createPageUrl("Vouchers"), icon: Receipt }
      ]
    },
    {
      title: "Communication",
      key: "communication",
      icon: MessageSquare,
      items: [
        { title: "SMS", url: createPageUrl("SMS"), icon: MessageSquare },
        { title: "Emails", url: createPageUrl("Emails"), icon: Mail }
      ]
    },
    {
      title: "Devices",
      key: "devices",
      icon: Router,
      items: [
        { title: "MikroTik", url: createPageUrl("MikroTik"), icon: Router },
        { title: "Equipment", url: createPageUrl("Equipment"), icon: HardDrive }
      ]
    }
  ];


  return (
    <SidebarProvider>
      <style>{`
        :root {
          --primary: 200 98% 39%;
          --primary-foreground: 0 0% 100%;
          --secondary: 215 28% 17%;
          --accent: 190 90% 50%;
          --muted: 210 20% 98%;
          --border: 214 20% 90%;
        }
        
        .nav-gradient {
          background: linear-gradient(135deg, #0891b2 0%, #06b6d4 100%);
        }
        
        .status-online { background: linear-gradient(135deg, #10b981 0%, #059669 100%); }
        .status-warning { background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%); }
        .status-error { background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%); }
        
        .card-hover {
          transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
        }
        
        .card-hover:hover {
          transform: translateY(-2px);
          box-shadow: 0 12px 28px -6px rgba(8, 145, 178, 0.2);
        }
      `}</style>
      
      <div className="min-h-screen flex w-full bg-gradient-to-br from-slate-50 via-cyan-50 to-slate-100">
        <Sidebar className="border-r border-slate-200 bg-white/95 backdrop-blur-sm">
          <SidebarHeader className="border-b border-slate-200 p-5">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 nav-gradient rounded-xl flex items-center justify-center shadow-lg">
                <Wifi className="w-6 h-6 text-white" />
              </div>
              <div>
                <h2 className="font-bold text-slate-900 text-lg">ISP Athilink</h2>
                <p className="text-xs text-slate-500 font-medium">
                  Management System
                </p>
              </div>
            </div>
          </SidebarHeader>
          
          <SidebarContent className="p-3">
            {navigationGroups.map((group) => (
              <SidebarGroup key={group.title}>
                {group.key ? (
                  <SidebarGroupLabel 
                    className="text-xs font-semibold text-slate-500 uppercase tracking-wider px-3 py-2 cursor-pointer flex items-center justify-between hover:text-slate-700 transition-colors"
                    onClick={() => toggleGroup(group.key)}
                  >
                    <div className="flex items-center gap-2">
                      <group.icon className="w-4 h-4" />
                      {group.title}
                    </div>
                    {expandedGroups[group.key] ? 
                      <ChevronDown className="w-3 h-3" /> : 
                      <ChevronRight className="w-3 h-3" />
                    }
                  </SidebarGroupLabel>
                ) : (
                  <SidebarGroupLabel className="text-xs font-semibold text-slate-500 uppercase tracking-wider px-3 py-2">
                    {group.title}
                  </SidebarGroupLabel>
                )}
                
                {(!group.key || expandedGroups[group.key]) && (
                  <SidebarGroupContent>
                    <SidebarMenu>
                      {group.items.map((item) => (
                        <SidebarMenuItem key={item.title}>
                          <SidebarMenuButton 
                            asChild 
                            className={`mb-1 rounded-xl transition-all duration-200 ${
                              location.pathname === item.url 
                                ? 'nav-gradient text-white shadow-md' 
                                : 'hover:bg-slate-100 text-slate-700'
                            }`}
                          >
                            <Link to={item.url} className="flex items-center gap-3 px-4 py-2.5 relative">
                              <item.icon className="w-5 h-5" />
                              <span className="font-medium">{item.title}</span>
                              {item.badge > 0 && (
                                <Badge className="ml-auto bg-red-500 text-white text-xs">
                                  {item.badge}
                                </Badge>
                              )}
                            </Link>
                          </SidebarMenuButton>
                        </SidebarMenuItem>
                      ))}
                    </SidebarMenu>
                  </SidebarGroupContent>
                )}
              </SidebarGroup>
            ))}

            <SidebarGroup>
              <SidebarGroupLabel className="text-xs font-semibold text-slate-500 uppercase tracking-wider px-3 py-2">
                System
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  <SidebarMenuItem>
                    <SidebarMenuButton 
                      asChild 
                      className="mb-1 rounded-xl hover:bg-slate-100 text-slate-700"
                    >
                      <Link to={createPageUrl("Automation")} className="flex items-center gap-3 px-4 py-2.5">
                        <Settings className="w-5 h-5" />
                        <span className="font-medium">Automation</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                  <SidebarMenuItem>
                    <SidebarMenuButton 
                      asChild 
                      className="mb-1 rounded-xl hover:bg-slate-100 text-slate-700"
                    >
                      <Link to={createPageUrl("AuditLogs")} className="flex items-center gap-3 px-4 py-2.5">
                        <Shield className="w-5 h-5" />
                        <span className="font-medium">Audit Logs</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                  <SidebarMenuItem>
                    <SidebarMenuButton 
                      asChild 
                      className="mb-1 rounded-xl hover:bg-slate-100 text-slate-700"
                    >
                      <Link to={createPageUrl("AdminManagement")} className="flex items-center gap-3 px-4 py-2.5">
                        <UserCircle className="w-5 h-5" />
                        <span className="font-medium">Admin Users</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>

          <SidebarFooter className="border-t border-slate-200 p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 nav-gradient rounded-full flex items-center justify-center shadow-sm">
                  <span className="text-white font-semibold text-sm">
                    {user?.full_name?.[0]?.toUpperCase() || 'A'}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-slate-900 text-sm truncate">
                    {user?.full_name || 'Admin'}
                  </p>
                  <p className="text-xs text-slate-500 truncate capitalize">
                    {user?.role?.replace(/_/g, ' ') || 'admin'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => apiClient.auth.logout()}
                className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
                title="Logout"
              >
                <LogOut className="w-4 h-4 text-slate-500" />
              </button>
            </div>
          </SidebarFooter>
        </Sidebar>

        <main className="flex-1 flex flex-col">
          <header className="bg-white/80 backdrop-blur-sm border-b border-slate-200 px-6 py-4 md:hidden shadow-sm">
            <div className="flex items-center gap-4">
              <SidebarTrigger className="hover:bg-slate-100 p-2 rounded-lg transition-colors" />
              <h1 className="text-xl font-bold text-slate-900">ISP Athilink</h1>
            </div>
          </header>

          <div className="flex-1 overflow-auto">
            {children}
          </div>
        </main>
      </div>
    </SidebarProvider>
  );
}