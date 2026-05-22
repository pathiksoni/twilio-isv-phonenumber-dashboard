import { ReactNode } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Box } from '@twilio-paste/core/box';
import { Sidebar, SidebarBody, SidebarHeader, SidebarFooter } from '@twilio-paste/core/sidebar';
import { SidebarNavigation, SidebarNavigationItem } from '@twilio-paste/core/sidebar';
import { Text } from '@twilio-paste/core/text';
import { Button } from '@twilio-paste/core/button';
import { Stack } from '@twilio-paste/core/stack';
import { Separator } from '@twilio-paste/core/separator';
import { DataBarChartIcon } from '@twilio-paste/icons/esm/DataBarChartIcon';
import { SearchIcon } from '@twilio-paste/icons/esm/SearchIcon';
import { ProductSyncIcon } from '@twilio-paste/icons/esm/ProductSyncIcon';
import { DataTableIcon } from '@twilio-paste/icons/esm/DataTableIcon';
import { ProductSettingsIcon } from '@twilio-paste/icons/esm/ProductSettingsIcon';
import { LogOutIcon } from '@twilio-paste/icons/esm/LogOutIcon';
import { useAuth } from '../../contexts/AuthContext';

interface AppLayoutProps {
  children: ReactNode;
}

export function AppLayout({ children }: AppLayoutProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const { account, logout } = useAuth();

  const navItems = [
    { path: '/dashboard', label: 'Dashboard', icon: DataBarChartIcon },
    { path: '/search', label: 'Search', icon: SearchIcon },
    { path: '/sync', label: 'Sync', icon: ProductSyncIcon },
    { path: '/reports', label: 'Reports', icon: DataTableIcon },
    { path: '/settings', label: 'Settings', icon: ProductSettingsIcon },
  ];

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <Box display="flex" minHeight="100vh">
      <Box width="250px" flexShrink={0}>
        <Sidebar aria-label="Main navigation">
          <SidebarHeader>
            <Box paddingY="space60" paddingX="space70">
              <Text as="h2" fontSize="fontSize60" fontWeight="fontWeightBold" color="colorTextBrandHighlight">
                Twilio Number Explorer
              </Text>
            </Box>
          </SidebarHeader>
          <SidebarBody>
            <SidebarNavigation aria-label="Main">
              {navItems.map((item) => (
                <SidebarNavigationItem
                  key={item.path}
                  href={item.path}
                  onClick={(e) => {
                    e.preventDefault();
                    navigate(item.path);
                  }}
                  selected={location.pathname === item.path}
                  icon={<item.icon decorative />}
                >
                  {item.label}
                </SidebarNavigationItem>
              ))}
            </SidebarNavigation>
          </SidebarBody>
          <SidebarFooter>
            <Box paddingX="space70" paddingY="space60">
              <Stack orientation="vertical" spacing="space40">
                <Box>
                  <Text as="p" fontSize="fontSize20" fontWeight="fontWeightBold">
                    {account?.friendlyName}
                  </Text>
                  <Text as="p" fontSize="fontSize10" color="colorTextWeak" fontFamily="fontFamilyCode">
                    {account?.accountSid}
                  </Text>
                </Box>
                <Separator orientation="horizontal" />
                <Button
                  variant="destructive_secondary"
                  size="small"
                  fullWidth
                  onClick={handleLogout}
                >
                  <LogOutIcon decorative />
                  Sign Out
                </Button>
              </Stack>
            </Box>
          </SidebarFooter>
        </Sidebar>
      </Box>
      <Box flex="1" paddingX="space70" paddingY="space60" minWidth={0}>
        {children}
      </Box>
    </Box>
  );
}
