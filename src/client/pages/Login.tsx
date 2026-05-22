import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box } from '@twilio-paste/core/box';
import { Heading } from '@twilio-paste/core/heading';
import { Card } from '@twilio-paste/core/card';
import { Input } from '@twilio-paste/core/input';
import { Label } from '@twilio-paste/core/label';
import { Button } from '@twilio-paste/core/button';
import { Stack } from '@twilio-paste/core/stack';
import { Text } from '@twilio-paste/core/text';
import { RadioGroup, Radio } from '@twilio-paste/core/radio-group';
import { HelpText } from '@twilio-paste/core/help-text';
import { useToaster, Toaster } from '@twilio-paste/core/toast';
import { useAuth } from '../contexts/AuthContext';

export function Login() {
  const navigate = useNavigate();
  const toaster = useToaster();
  const { login } = useAuth();

  const [accountSid, setAccountSid] = useState('');
  const [authToken, setAuthToken] = useState('');
  const [storageMode, setStorageMode] = useState<'session' | 'encrypted'>('encrypted');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!accountSid || !authToken) {
      toaster.push({
        message: 'Please enter both Account SID and Auth Token',
        variant: 'error',
        dismissAfter: 4000,
      });
      return;
    }

    try {
      setIsLoading(true);
      await login(accountSid, authToken, storageMode);

      toaster.push({
        message: 'Login successful!',
        variant: 'success',
        dismissAfter: 3000,
      });

      // Check if this is first login (no data synced yet)
      const token = localStorage.getItem('authToken');
      const statsResponse = await fetch('/api/aggregates', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (statsResponse.ok) {
        const result = await statsResponse.json();
        const totalNumbers = result.data?.totalNumbers || 0;

        // If no phone numbers, redirect to sync page for first-time setup
        if (totalNumbers === 0) {
          toaster.push({
            message: 'Welcome! Please sync your Twilio data to get started.',
            variant: 'neutral',
            dismissAfter: 5000,
          });
          navigate('/sync');
          return;
        }
      }

      // Navigate to dashboard if data exists
      navigate('/dashboard');
    } catch (err) {
      console.error('Login error:', err);
      toaster.push({
        message: err instanceof Error ? err.message : 'Login failed',
        variant: 'error',
        dismissAfter: 4000,
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Box
      display="flex"
      justifyContent="center"
      alignItems="center"
      minHeight="100vh"
      backgroundColor="colorBackgroundBody"
    >
      <Toaster {...toaster} />
      <Box width="100%" maxWidth="500px" paddingX="space70">
        <Card padding="space100">
          <Stack orientation="vertical" spacing="space70">
            <Box textAlign="center">
              <Heading as="h1" variant="heading10" marginBottom="space30">
                Twilio Number Explorer
              </Heading>
              <Text as="p" color="colorTextWeak">
                Sign in with your Twilio credentials
              </Text>
            </Box>

            <form onSubmit={handleSubmit}>
              <Stack orientation="vertical" spacing="space60">
                <Box>
                  <Label htmlFor="account-sid" required>
                    Account SID
                  </Label>
                  <Input
                    id="account-sid"
                    type="text"
                    placeholder="ACXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX"
                    value={accountSid}
                    onChange={(e) => setAccountSid(e.target.value)}
                    disabled={isLoading}
                  />
                </Box>

                <Box>
                  <Label htmlFor="auth-token" required>
                    Auth Token
                  </Label>
                  <Input
                    id="auth-token"
                    type="password"
                    placeholder="Your Twilio Auth Token"
                    value={authToken}
                    onChange={(e) => setAuthToken(e.target.value)}
                    disabled={isLoading}
                  />
                </Box>

                <Box>
                  <RadioGroup
                    name="storage-mode"
                    value={storageMode}
                    legend="Credential Storage"
                    helpText="Choose how your credentials should be stored"
                    onChange={(value) => setStorageMode(value as 'session' | 'encrypted')}
                  >
                    <Radio
                      id="encrypted"
                      value="encrypted"
                      name="storage-mode"
                    >
                      Encrypted Storage (Recommended)
                    </Radio>
                    <HelpText marginTop="space20" marginLeft="space70">
                      Credentials encrypted and saved to database. Survives server restarts. Required for scheduled syncs.
                    </HelpText>

                    <Radio
                      id="session"
                      value="session"
                      name="storage-mode"
                    >
                      Session Only
                    </Radio>
                    <HelpText marginTop="space20" marginLeft="space70">
                      Credentials stored in memory only. Cleared on server restart or logout.
                    </HelpText>
                  </RadioGroup>
                </Box>

                <Box>
                  <Button
                    type="submit"
                    variant="primary"
                    fullWidth
                    disabled={isLoading || !accountSid || !authToken}
                  >
                    {isLoading ? 'Signing in...' : 'Sign In'}
                  </Button>
                </Box>
              </Stack>
            </form>

            <Box
              paddingTop="space60"
              borderTopWidth="borderWidth10"
              borderTopStyle="solid"
              borderTopColor="colorBorderWeak"
            >
              <Text as="p" fontSize="fontSize20" color="colorTextWeak">
                Your credentials are verified with Twilio and stored securely using AES-256-GCM encryption with machine-specific keys.
                Sessions expire after 24 hours of inactivity.
              </Text>
            </Box>
          </Stack>
        </Card>
      </Box>
    </Box>
  );
}
