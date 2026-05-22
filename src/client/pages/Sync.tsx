import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box } from '@twilio-paste/core/box';
import { Heading } from '@twilio-paste/core/heading';
import { Card } from '@twilio-paste/core/card';
import { Button } from '@twilio-paste/core/button';
import { Stack } from '@twilio-paste/core/stack';
import { Text } from '@twilio-paste/core/text';
import { RadioGroup, Radio } from '@twilio-paste/core/radio-group';
import { Label } from '@twilio-paste/core/label';
import { Spinner } from '@twilio-paste/core/spinner';
import { ProductSyncIcon } from '@twilio-paste/icons/esm/ProductSyncIcon';
import { useToaster, Toaster } from '@twilio-paste/core/toast';
import { fetchWithAuth } from '../utils/api';

type SyncMode = 'shallow' | 'deep' | 'delta';

interface SyncProgress {
  phase: string;
  current: number;
  total: number;
  message: string;
}

interface ActiveSync {
  isRunning: boolean;
  syncId: number | null;
  metadata?: {
    id: number;
    syncType: string;
    startedAt: string;
    status: string;
    totalSubaccounts?: number;
    processedSubaccounts?: number;
    totalNumbers?: number;
    processedNumbers?: number;
  };
}

export function Sync() {
  const navigate = useNavigate();
  const toaster = useToaster();
  const [syncMode, setSyncMode] = useState<SyncMode>('deep');
  const [syncing, setSyncing] = useState(false);
  const [progress, setProgress] = useState<SyncProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [logs, setLogs] = useState<string[]>([]);
  const [isFirstTime, setIsFirstTime] = useState(false);
  const [activeSync, setActiveSync] = useState<ActiveSync | null>(null);
  const [loadingActiveSync, setLoadingActiveSync] = useState(true);
  const eventSourceRef = useRef<EventSource | null>(null);

  useEffect(() => {
    console.log('Sync page mounted, fetching data...');
    checkFirstTime();
    fetchActiveSync();

    // Cleanup function
    return () => {
      console.log('Sync page unmounting...');
      if (eventSourceRef.current) {
        console.log('Cleaning up SSE connection');
        eventSourceRef.current.close();
        eventSourceRef.current = null;
      }
    };
  }, []);


  const checkFirstTime = async () => {
    try {
      const token = localStorage.getItem('authToken');
      const response = await fetch('/api/aggregates', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const result = await response.json();
        const totalNumbers = result.data?.totalNumbers || 0;
        setIsFirstTime(totalNumbers === 0);
      }
    } catch (err) {
      console.error('Failed to check data status:', err);
    }
  };

  const fetchActiveSync = async () => {
    try {
      setLoadingActiveSync(true);
      const response = await fetchWithAuth('/api/sync/current');

      if (response.ok) {
        const result = await response.json();
        console.log('Fetched active sync:', result.data);

        // Set active sync state
        setActiveSync(result.data);

        // If there's an active sync, set syncing state and connect to SSE
        if (result.data.isRunning) {
          console.log('Active sync detected, connecting to SSE...');
          setSyncing(true);
          setLogs(['⚡ Reconnecting to active sync...']);

          // Connect to SSE to get live updates
          connectToSyncStatus();
        } else {
          console.log('No active sync detected');
          setSyncing(false);
        }
      }
    } catch (err) {
      console.error('Failed to fetch active sync:', err);
    } finally {
      setLoadingActiveSync(false);
    }
  };

  const killSync = async () => {
    if (!confirm('Are you sure you want to stop the current sync? This action cannot be undone.')) {
      return;
    }

    try {
      const response = await fetchWithAuth('/api/sync/stop', {
        method: 'POST',
      });

      if (response.ok) {
        toaster.push({
          message: 'Sync stopped successfully',
          variant: 'success',
          dismissAfter: 4000,
        });

        setSyncing(false);
        setActiveSync(null);
        setProgress(null);
        setLogs((prev) => [...prev, '⚠ Sync stopped by user']);

        // Close SSE connection
        if (eventSourceRef.current) {
          eventSourceRef.current.close();
          eventSourceRef.current = null;
        }
      } else {
        const result = await response.json();
        throw new Error(result.error || 'Failed to stop sync');
      }
    } catch (err) {
      console.error('Failed to stop sync:', err);
      toaster.push({
        message: err instanceof Error ? err.message : 'Failed to stop sync',
        variant: 'error',
        dismissAfter: 4000,
      });
    }
  };

  const connectToSyncStatus = () => {
    // Close existing connection if any
    if (eventSourceRef.current) {
      console.log('Closing existing SSE connection');
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }

    const token = localStorage.getItem('authToken');
    console.log('Connecting to SSE stream...');
    const eventSource = new EventSource(`/api/sync/status?token=${token}`);
    eventSourceRef.current = eventSource;

    eventSource.onopen = () => {
      console.log('SSE connection opened');
    };

    eventSource.addEventListener('heartbeat', (event) => {
      console.log('SSE heartbeat received');
    });

    eventSource.addEventListener('progress', (event) => {
      console.log('SSE progress event:', event.data);
      const data = JSON.parse(event.data);
      setProgress({
        phase: data.phase || 'Processing',
        current: data.current || 0,
        total: data.total || 1,
        message: data.message || '',
      });
      setLogs((prev) => [...prev, data.message || 'Processing...']);
    });

    eventSource.addEventListener('complete', (event) => {
      console.log('SSE complete event:', event.data);
      const data = JSON.parse(event.data);
      setLogs((prev) => [...prev, `✓ Sync complete!`]);
      setSyncing(false);
      setActiveSync(null);
      eventSource.close();

      toaster.push({
        message: 'Sync completed successfully!',
        variant: 'success',
        dismissAfter: 4000,
      });

      if (isFirstTime) {
        setTimeout(() => {
          navigate('/dashboard');
        }, 2000);
      }
    });

    eventSource.addEventListener('error-event', (event) => {
      console.log('SSE error event:', event.data);
      const data = JSON.parse(event.data);
      setError(data.message);
      setSyncing(false);
      setActiveSync(null);
      eventSource.close();

      toaster.push({
        message: data.message || 'Sync failed',
        variant: 'error',
        dismissAfter: 4000,
      });
    });

    eventSource.onerror = (err) => {
      console.error('SSE connection error:', err);
      setError('Connection to server lost');
      setSyncing(false);
      eventSource.close();
    };
  };

  const handleSync = async () => {
    try {
      setSyncing(true);
      setError(null);
      setProgress(null);
      setLogs([]);

      // Step 1: Start the sync via POST
      const startResponse = await fetchWithAuth('/api/sync/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: syncMode,
        }),
      });

      if (!startResponse.ok) {
        const result = await startResponse.json();
        throw new Error(result.error || result.message || 'Failed to start sync');
      }

      const startResult = await startResponse.json();
      setActiveSync({
        isRunning: true,
        syncId: startResult.data.syncId,
      });

      setLogs(['✓ Sync started...']);

      // Step 2: Connect to SSE for progress updates
      connectToSyncStatus();
    } catch (err) {
      console.error('Sync error:', err);
      setError(err instanceof Error ? err.message : 'Unknown error');
      setSyncing(false);

      toaster.push({
        message: err instanceof Error ? err.message : 'Sync failed',
        variant: 'error',
        dismissAfter: 4000,
      });
    }
  };


  return (
    <Box>
      <Toaster {...toaster} />
      <Box display="flex" justifyContent="space-between" alignItems="center" marginBottom="space70">
        <Heading as="h1" variant="heading10">
          Sync with Twilio
        </Heading>
        <Button
          variant="secondary"
          size="small"
          onClick={() => fetchActiveSync()}
          disabled={loadingActiveSync}
        >
          {loadingActiveSync ? 'Checking...' : 'Refresh Status'}
        </Button>
      </Box>

      {loadingActiveSync && (
        <Card marginBottom="space70">
          <Box display="flex" alignItems="center" gap="space40">
            <Spinner size="sizeIcon50" decorative />
            <Text as="p">Checking for active syncs...</Text>
          </Box>
        </Card>
      )}

      {!loadingActiveSync && isFirstTime && !activeSync?.isRunning && (
        <Card marginBottom="space70">
          <Stack orientation="vertical" spacing="space40">
            <Heading as="h3" variant="heading30">
              👋 Welcome to Twilio Number Explorer!
            </Heading>
            <Text as="p">
              This is your first time here. To get started, run a <strong>Deep Sync</strong> to import all your
              phone numbers and subaccounts from Twilio. This may take a few minutes depending on
              how many phone numbers you have.
            </Text>
            <Text as="p" color="colorTextWeak" fontSize="fontSize20">
              After the initial sync, you can use <strong>Delta Sync</strong> for faster incremental updates.
            </Text>
          </Stack>
        </Card>
      )}

      {/* Active Sync Display */}
      {activeSync?.isRunning && (
        <Card marginBottom="space70">
          <Stack orientation="vertical" spacing="space50">
            <Box display="flex" justifyContent="space-between" alignItems="center">
              <Box display="flex" alignItems="center" gap="space30">
                <Spinner size="sizeIcon50" decorative />
                <Heading as="h3" variant="heading30">
                  Sync in Progress
                </Heading>
              </Box>
              <Button
                variant="destructive"
                size="small"
                onClick={killSync}
              >
                Kill Sync
              </Button>
            </Box>

            {activeSync.metadata && (
              <Stack orientation="vertical" spacing="space30">
                <Box display="flex" justifyContent="space-between">
                  <Text as="span" color="colorTextWeak">Sync Type:</Text>
                  <Text as="span" fontWeight="fontWeightBold" textTransform="capitalize">
                    {activeSync.metadata.syncType}
                  </Text>
                </Box>
                <Box display="flex" justifyContent="space-between">
                  <Text as="span" color="colorTextWeak">Status:</Text>
                  <Text as="span" fontWeight="fontWeightBold" textTransform="capitalize">
                    {activeSync.metadata.status}
                  </Text>
                </Box>
                <Box display="flex" justifyContent="space-between">
                  <Text as="span" color="colorTextWeak">Started:</Text>
                  <Text as="span" fontFamily="fontFamilyCode" fontSize="fontSize20">
                    {new Date(activeSync.metadata.startedAt).toLocaleString()}
                  </Text>
                </Box>
                {activeSync.metadata.processedSubaccounts !== undefined && (
                  <Box display="flex" justifyContent="space-between">
                    <Text as="span" color="colorTextWeak">Subaccounts:</Text>
                    <Text as="span">
                      {activeSync.metadata.processedSubaccounts} / {activeSync.metadata.totalSubaccounts || '?'}
                    </Text>
                  </Box>
                )}
                {activeSync.metadata.processedNumbers !== undefined && (
                  <Box display="flex" justifyContent="space-between">
                    <Text as="span" color="colorTextWeak">Phone Numbers:</Text>
                    <Text as="span">
                      {activeSync.metadata.processedNumbers} / {activeSync.metadata.totalNumbers || '?'}
                    </Text>
                  </Box>
                )}
              </Stack>
            )}

            <Box
              paddingTop="space40"
              borderTopWidth="borderWidth10"
              borderTopStyle="solid"
              borderTopColor="colorBorderWeak"
            >
              <Text as="p" fontSize="fontSize20" color="colorTextWarning">
                ⚠️ This sync was started in another session or page. You can monitor it here or kill it if needed.
              </Text>
            </Box>
          </Stack>
        </Card>
      )}

      <Stack orientation="vertical" spacing="space70">
        {/* Control Panel */}
        <Card>
          <Heading as="h3" variant="heading30" marginBottom="space50">
            Sync Control Panel
          </Heading>

          <Stack orientation="vertical" spacing="space60">
            <Box>
              <Label htmlFor="sync-mode">Sync Mode</Label>
              <RadioGroup
                id="sync-mode"
                name="syncMode"
                value={syncMode}
                onChange={(value) => setSyncMode(value as SyncMode)}
                legend="Select sync mode"
                disabled={syncing}
              >
                <Radio value="shallow" id="mode-shallow">
                  <Box>
                    <Text as="span" fontWeight="fontWeightBold">Shallow</Text>
                    <Text as="p" fontSize="fontSize20" color="colorTextWeak">
                      Sync only subaccount metadata (fastest)
                    </Text>
                  </Box>
                </Radio>
                <Radio value="delta" id="mode-delta">
                  <Box>
                    <Text as="span" fontWeight="fontWeightBold">Delta</Text>
                    <Text as="p" fontSize="fontSize20" color="colorTextWeak">
                      Incremental sync - only new/changed numbers (recommended)
                    </Text>
                  </Box>
                </Radio>
                <Radio value="deep" id="mode-deep">
                  <Box>
                    <Text as="span" fontWeight="fontWeightBold">Deep</Text>
                    <Text as="p" fontSize="fontSize20" color="colorTextWeak">
                      Full sync - all numbers from all subaccounts (slowest)
                    </Text>
                  </Box>
                </Radio>
              </RadioGroup>
            </Box>

            <Box>
              <Button
                variant="primary"
                onClick={handleSync}
                disabled={syncing || activeSync?.isRunning || loadingActiveSync}
              >
                <ProductSyncIcon decorative />
                {syncing || activeSync?.isRunning ? 'Sync in Progress...' : 'Start Sync'}
              </Button>
              {(syncing || activeSync?.isRunning) && (
                <Text as="p" fontSize="fontSize20" color="colorTextWeak" marginTop="space30">
                  A sync is already running. Use the "Kill Sync" button above to stop it.
                </Text>
              )}
            </Box>
          </Stack>
        </Card>

        {/* Progress HUD */}
        {(syncing || progress || logs.length > 0) && (
          <Card>
            <Heading as="h3" variant="heading30" marginBottom="space50">
              Sync Progress
            </Heading>

            {syncing && progress && (
              <Box marginBottom="space50">
                <Box display="flex" justifyContent="space-between" marginBottom="space30">
                  <Text as="span">{progress.phase}</Text>
                  <Text as="span">
                    {progress.current} / {progress.total}
                  </Text>
                </Box>
                <Box backgroundColor="colorBackgroundStrong" height="8px" borderRadius="borderRadius20">
                  <Box
                    backgroundColor="colorBackgroundBrandHighlight"
                    height="100%"
                    borderRadius="borderRadius20"
                    width={`${(progress.current / progress.total) * 100}%`}
                    transition="width 0.3s ease"
                  />
                </Box>
              </Box>
            )}

            {syncing && !progress && (
              <Box display="flex" alignItems="center" gap="space40" marginBottom="space50">
                <Spinner size="sizeIcon50" decorative />
                <Text as="span">Initializing sync...</Text>
              </Box>
            )}

            {/* Logs */}
            {logs.length > 0 && (
              <Box
                backgroundColor="colorBackgroundBodyInverse"
                padding="space50"
                borderRadius="borderRadius20"
                maxHeight="300px"
                overflowY="auto"
              >
                <Stack orientation="vertical" spacing="space20">
                  {logs.map((log, index) => (
                    <Text
                      key={index}
                      as="p"
                      fontFamily="fontFamilyCode"
                      fontSize="fontSize20"
                      color="colorTextInverse"
                    >
                      {log}
                    </Text>
                  ))}
                </Stack>
              </Box>
            )}

            {error && (
              <Box marginTop="space50">
                <Text as="p" color="colorTextError">
                  Error: {error}
                </Text>
              </Box>
            )}
          </Card>
        )}
      </Stack>
    </Box>
  );
}
