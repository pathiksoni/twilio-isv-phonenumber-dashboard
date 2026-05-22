import { useEffect, useState } from 'react';
import { Box } from '@twilio-paste/core/box';
import { Heading } from '@twilio-paste/core/heading';
import { Card } from '@twilio-paste/core/card';
import { Text } from '@twilio-paste/core/text';
import { Spinner } from '@twilio-paste/core/spinner';
import { Stack } from '@twilio-paste/core/stack';
import { fetchWithAuth } from '../utils/api';

interface AggregateStats {
  totalNumbers: number;
  totalSubaccounts: number;
  byStatus: Record<string, number>;
  byType: Record<string, number>;
  bySmsCapable: { yes: number; no: number };
  byVoiceCapable: { yes: number; no: number };
  byMmsCapable: { yes: number; no: number };
}

export function Dashboard() {
  const [stats, setStats] = useState<AggregateStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      setLoading(true);
      const response = await fetchWithAuth('/api/aggregates');
      if (!response.ok) throw new Error('Failed to fetch stats');
      const result = await response.json();
      setStats(result.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <Spinner size="sizeIcon110" decorative={false} title="Loading statistics" />
      </Box>
    );
  }

  if (error) {
    return (
      <Box>
        <Heading as="h1" variant="heading10">Dashboard</Heading>
        <Text as="p" color="colorTextError">Error: {error}</Text>
      </Box>
    );
  }

  if (!stats) return null;

  return (
    <Box>
      <Heading as="h1" variant="heading10" marginBottom="space70">
        Dashboard
      </Heading>

      <Stack orientation="vertical" spacing="space70">
        {/* Overview Cards */}
        <Box display="grid" gridTemplateColumns="repeat(auto-fit, minmax(250px, 1fr))" gridGap="space70">
          <Card>
            <Heading as="h3" variant="heading30" marginBottom="space40">
              Total Phone Numbers
            </Heading>
            <Text as="p" fontSize="fontSize80" fontWeight="fontWeightBold" color="colorTextBrandHighlight">
              {stats.totalNumbers.toLocaleString()}
            </Text>
          </Card>
          <Card>
            <Heading as="h3" variant="heading30" marginBottom="space40">
              Total Subaccounts
            </Heading>
            <Text as="p" fontSize="fontSize80" fontWeight="fontWeightBold" color="colorTextBrandHighlight">
              {stats.totalSubaccounts.toLocaleString()}
            </Text>
          </Card>
        </Box>

        {/* Status Distribution */}
        <Card>
          <Heading as="h3" variant="heading30" marginBottom="space50">
            By Status
          </Heading>
          <Stack orientation="vertical" spacing="space30">
            {Object.entries(stats.byStatus).map(([status, count]) => (
              <Box key={status} display="flex" justifyContent="space-between">
                <Text as="span">{status || 'Unknown'}</Text>
                <Text as="span" fontWeight="fontWeightBold">{count.toLocaleString()}</Text>
              </Box>
            ))}
          </Stack>
        </Card>

        {/* Type Distribution */}
        <Card>
          <Heading as="h3" variant="heading30" marginBottom="space50">
            By Type
          </Heading>
          <Stack orientation="vertical" spacing="space30">
            {Object.entries(stats.byType).map(([type, count]) => (
              <Box key={type} display="flex" justifyContent="space-between">
                <Text as="span">{type || 'Unknown'}</Text>
                <Text as="span" fontWeight="fontWeightBold">{count.toLocaleString()}</Text>
              </Box>
            ))}
          </Stack>
        </Card>

        {/* Capabilities */}
        <Card>
          <Heading as="h3" variant="heading30" marginBottom="space50">
            Capabilities
          </Heading>
          <Stack orientation="vertical" spacing="space40">
            <Box>
              <Text as="p" fontWeight="fontWeightBold" marginBottom="space20">SMS Capable</Text>
              <Box display="flex" justifyContent="space-between" paddingLeft="space40">
                <Text as="span">Yes: {stats.bySmsCapable.yes.toLocaleString()}</Text>
                <Text as="span">No: {stats.bySmsCapable.no.toLocaleString()}</Text>
              </Box>
            </Box>
            <Box>
              <Text as="p" fontWeight="fontWeightBold" marginBottom="space20">Voice Capable</Text>
              <Box display="flex" justifyContent="space-between" paddingLeft="space40">
                <Text as="span">Yes: {stats.byVoiceCapable.yes.toLocaleString()}</Text>
                <Text as="span">No: {stats.byVoiceCapable.no.toLocaleString()}</Text>
              </Box>
            </Box>
            <Box>
              <Text as="p" fontWeight="fontWeightBold" marginBottom="space20">MMS Capable</Text>
              <Box display="flex" justifyContent="space-between" paddingLeft="space40">
                <Text as="span">Yes: {stats.byMmsCapable.yes.toLocaleString()}</Text>
                <Text as="span">No: {stats.byMmsCapable.no.toLocaleString()}</Text>
              </Box>
            </Box>
          </Stack>
        </Card>
      </Stack>
    </Box>
  );
}
