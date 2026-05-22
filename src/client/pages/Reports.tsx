import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box } from '@twilio-paste/core/box';
import { Heading } from '@twilio-paste/core/heading';
import { Card } from '@twilio-paste/core/card';
import { Text } from '@twilio-paste/core/text';
import { Spinner } from '@twilio-paste/core/spinner';
import { Button } from '@twilio-paste/core/button';
import { Stack } from '@twilio-paste/core/stack';
import { Table, THead, TBody, Tr, Th, Td } from '@twilio-paste/core/table';
import { Badge } from '@twilio-paste/core/badge';
import { Anchor } from '@twilio-paste/core/anchor';
import { DownloadIcon } from '@twilio-paste/icons/esm/DownloadIcon';
import { useAuth } from '../contexts/AuthContext';
import { fetchWithAuth } from '../utils/api';

interface Subaccount {
  sid: string;
  friendlyName: string;
  status: string;
  numberCount: number;
  parentAccountSid?: string;
}

export function Reports() {
  const { account } = useAuth();
  const navigate = useNavigate();
  const [subaccounts, setSubaccounts] = useState<Subaccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [totalNumbers, setTotalNumbers] = useState(0);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    fetchSubaccounts();
  }, []);

  const fetchSubaccounts = async () => {
    try {
      setLoading(true);
      const response = await fetchWithAuth('/api/subaccounts');
      if (!response.ok) throw new Error('Failed to fetch subaccounts');
      const result = await response.json();

      // Sort by numberCount descending (most phone numbers first)
      const sorted = [...result.data].sort((a, b) => b.numberCount - a.numberCount);
      setSubaccounts(sorted);

      // Calculate total phone numbers
      const total = sorted.reduce((sum, acc) => sum + acc.numberCount, 0);
      setTotalNumbers(total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  const handleExportCSV = async () => {
    try {
      setExporting(true);
      const response = await fetchWithAuth('/api/subaccounts/export/csv');

      if (!response.ok) throw new Error('Failed to export CSV');

      // Get the CSV content
      const csvContent = await response.text();

      // Create a blob and download
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;

      // Get filename from Content-Disposition header or use default
      const contentDisposition = response.headers.get('Content-Disposition');
      const filenameMatch = contentDisposition?.match(/filename="(.+)"/);
      const filename = filenameMatch ? filenameMatch[1] : `twilio-subaccounts-${new Date().toISOString().split('T')[0]}.csv`;

      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Export error:', err);
      setError(err instanceof Error ? err.message : 'Failed to export CSV');
    } finally {
      setExporting(false);
    }
  };

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <Spinner size="sizeIcon110" decorative={false} title="Loading report" />
      </Box>
    );
  }

  if (error) {
    return (
      <Box>
        <Heading as="h1" variant="heading10">Reports</Heading>
        <Text as="p" color="colorTextError">Error: {error}</Text>
      </Box>
    );
  }

  if (!account) return null;

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" marginBottom="space70">
        <Heading as="h1" variant="heading10">
          Phone Numbers by Subaccount
        </Heading>
        <Box display="flex" alignItems="center" columnGap="space50">
          <Text as="p" fontSize="fontSize20" color="colorTextWeak">
            Generated: {new Date().toLocaleString()}
          </Text>
          <Button
            variant="secondary"
            onClick={handleExportCSV}
            loading={exporting}
            disabled={exporting || subaccounts.length === 0}
          >
            <DownloadIcon decorative />
            Export CSV
          </Button>
        </Box>
      </Box>

      <Stack orientation="vertical" spacing="space70">
        {/* Summary Card */}
        <Card>
          <Box display="flex" justifyContent="space-between" alignItems="center">
            <Box>
              <Text as="p" fontSize="fontSize20" color="colorTextWeak">
                Account: {account.friendlyName}
              </Text>
              <Text as="p" fontSize="fontSize10" color="colorTextWeak" fontFamily="fontFamilyCode">
                {account.accountSid}
              </Text>
            </Box>
            <Box textAlign="right">
              <Text as="p" fontSize="fontSize60" fontWeight="fontWeightBold">
                {totalNumbers.toLocaleString()}
              </Text>
              <Text as="p" fontSize="fontSize20" color="colorTextWeak">
                Total Phone Numbers
              </Text>
            </Box>
          </Box>
        </Card>

        {/* Subaccounts Table */}
        <Card>
          <Heading as="h2" variant="heading20" marginBottom="space60">
            Subaccount Breakdown
          </Heading>

          {subaccounts.length === 0 ? (
            <Box padding="space80" textAlign="center">
              <Text as="p" color="colorTextWeak">
                No subaccounts found. Run a sync to populate data.
              </Text>
            </Box>
          ) : (
            <Table>
              <THead>
                <Tr>
                  <Th>Rank</Th>
                  <Th>Subaccount Name</Th>
                  <Th>Account SID</Th>
                  <Th>Status</Th>
                  <Th textAlign="right">Phone Numbers</Th>
                  <Th textAlign="right">Percentage</Th>
                </Tr>
              </THead>
              <TBody>
                {subaccounts.map((subaccount, index) => {
                  const percentage = totalNumbers > 0
                    ? ((subaccount.numberCount / totalNumbers) * 100).toFixed(1)
                    : '0.0';

                  return (
                    <Tr key={subaccount.sid}>
                      <Td>
                        <Text as="span" fontWeight="fontWeightBold" color="colorTextWeak">
                          #{index + 1}
                        </Text>
                      </Td>
                      <Td>
                        <Anchor
                          href={`/reports/${subaccount.sid}`}
                          onClick={(e) => {
                            e.preventDefault();
                            navigate(`/reports/${subaccount.sid}`);
                          }}
                        >
                          <Text as="span" fontWeight="fontWeightBold">
                            {subaccount.friendlyName}
                          </Text>
                        </Anchor>
                      </Td>
                      <Td>
                        <Anchor
                          href={`/reports/${subaccount.sid}`}
                          onClick={(e) => {
                            e.preventDefault();
                            navigate(`/reports/${subaccount.sid}`);
                          }}
                        >
                          <Text as="span" fontFamily="fontFamilyCode" fontSize="fontSize20">
                            {subaccount.sid}
                          </Text>
                        </Anchor>
                      </Td>
                      <Td>
                        <Badge
                          as="span"
                          variant={subaccount.status === 'active' ? 'success' : 'neutral'}
                        >
                          {subaccount.status}
                        </Badge>
                      </Td>
                      <Td textAlign="right">
                        <Text as="span" fontSize="fontSize40" fontWeight="fontWeightBold">
                          {subaccount.numberCount.toLocaleString()}
                        </Text>
                      </Td>
                      <Td textAlign="right">
                        <Text as="span" color="colorTextWeak">
                          {percentage}%
                        </Text>
                      </Td>
                    </Tr>
                  );
                })}
              </TBody>
            </Table>
          )}
        </Card>
      </Stack>
    </Box>
  );
}
