import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Box } from '@twilio-paste/core/box';
import { Heading } from '@twilio-paste/core/heading';
import { Card } from '@twilio-paste/core/card';
import { Text } from '@twilio-paste/core/text';
import { Spinner } from '@twilio-paste/core/spinner';
import { Button } from '@twilio-paste/core/button';
import { Checkbox } from '@twilio-paste/core/checkbox';
import { Stack } from '@twilio-paste/core/stack';
import { Table, THead, TBody, Tr, Th, Td } from '@twilio-paste/core/table';
import { Badge } from '@twilio-paste/core/badge';
import { AlertDialog } from '@twilio-paste/core/alert-dialog';
import { ArrowBackIcon } from '@twilio-paste/icons/esm/ArrowBackIcon';
import { DownloadIcon } from '@twilio-paste/icons/esm/DownloadIcon';
import { fetchWithAuth } from '../utils/api';
import { PhoneNumberModal } from '../components/PhoneNumberModal';
import { BulkActionBar } from '../components/BulkActionBar';
import { BulkEditModal } from '../components/BulkEditModal';

interface PhoneNumber {
  sid: string;
  phoneNumber: string;
  friendlyName: string;
  status: string;
  capabilities: {
    sms?: boolean;
    voice?: boolean;
    mms?: boolean;
  };
  origin?: string;
  beta: boolean;
}

interface Subaccount {
  sid: string;
  friendlyName: string;
  status: string;
  numberCount: number;
}

interface SelectionState {
  selectedIds: Set<string>;
  isAllSelected: boolean;
  isIndeterminate: boolean;
}

export function SubaccountDetail() {
  const { sid } = useParams<{ sid: string }>();
  const navigate = useNavigate();
  const [subaccount, setSubaccount] = useState<Subaccount | null>(null);
  const [phoneNumbers, setPhoneNumbers] = useState<PhoneNumber[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [selectedNumber, setSelectedNumber] = useState<PhoneNumber | null>(null);
  const [selection, setSelection] = useState<SelectionState>({
    selectedIds: new Set(),
    isAllSelected: false,
    isIndeterminate: false,
  });
  const [isBulkEditOpen, setIsBulkEditOpen] = useState(false);
  const [isConfirmDialogOpen, setIsConfirmDialogOpen] = useState(false);

  useEffect(() => {
    if (sid) {
      fetchSubaccountData();
    }
  }, [sid]);

  const fetchSubaccountData = async () => {
    try {
      setLoading(true);

      // Fetch subaccount info
      const subaccountResponse = await fetchWithAuth(`/api/subaccounts/${sid}`);
      if (!subaccountResponse.ok) throw new Error('Failed to fetch subaccount');
      const subaccountResult = await subaccountResponse.json();
      setSubaccount(subaccountResult.data);

      // Fetch phone numbers for this subaccount
      const numbersResponse = await fetchWithAuth(`/api/subaccounts/${sid}/numbers`);
      if (!numbersResponse.ok) throw new Error('Failed to fetch phone numbers');
      const numbersResult = await numbersResponse.json();
      setPhoneNumbers(numbersResult.data);

      // Clear selection when data changes
      handleClearSelection();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  const handleToggleRow = (phoneSid: string) => {
    setSelection((prev) => {
      const newSelection = new Set(prev.selectedIds);
      if (newSelection.has(phoneSid)) {
        newSelection.delete(phoneSid);
      } else {
        newSelection.add(phoneSid);
      }

      const newIsAllSelected = newSelection.size === phoneNumbers.length && phoneNumbers.length > 0;
      const newIsIndeterminate = newSelection.size > 0 && !newIsAllSelected;

      return {
        selectedIds: newSelection,
        isAllSelected: newIsAllSelected,
        isIndeterminate: newIsIndeterminate,
      };
    });
  };

  const handleSelectAll = () => {
    if (selection.isAllSelected) {
      // Deselect all
      setSelection({
        selectedIds: new Set(),
        isAllSelected: false,
        isIndeterminate: false,
      });
    } else {
      // Select all
      setSelection({
        selectedIds: new Set(phoneNumbers.map((n) => n.sid)),
        isAllSelected: true,
        isIndeterminate: false,
      });
    }
  };

  const handleClearSelection = () => {
    setSelection({
      selectedIds: new Set(),
      isAllSelected: false,
      isIndeterminate: false,
    });
  };

  const handleBulkEdit = () => {
    setIsBulkEditOpen(true);
  };

  const handleConfigureAll = () => {
    // Show confirmation dialog first
    setIsConfirmDialogOpen(true);
  };

  const handleConfirmConfigureAll = async () => {
    setIsConfirmDialogOpen(false);

    // Fetch ALL phone numbers for this subaccount (in case UI is paginated/filtered in future)
    try {
      const numbersResponse = await fetchWithAuth(`/api/subaccounts/${sid}/numbers`);
      if (!numbersResponse.ok) throw new Error('Failed to fetch phone numbers');
      const numbersResult = await numbersResponse.json();
      const allNumbers = numbersResult.data;

      // Select all phone numbers and open bulk edit
      const allSids = new Set(allNumbers.map((n: PhoneNumber) => n.sid));
      setSelection({
        selectedIds: allSids,
        isAllSelected: true,
        isIndeterminate: false,
      });
      setIsBulkEditOpen(true);
    } catch (err) {
      setError('Failed to load phone numbers for bulk configuration');
    }
  };

  const handleBulkExport = async () => {
    try {
      setExporting(true);

      // Get selected numbers' data for export
      const selectedNumbers = phoneNumbers.filter((n) => selection.selectedIds.has(n.sid));

      // Build CSV content
      const headers = ['Phone Number', 'Friendly Name', 'SID', 'Status', 'Capabilities', 'Type'];
      const rows = selectedNumbers.map((n) => [
        n.phoneNumber,
        n.friendlyName || '',
        n.sid,
        n.status,
        [
          n.capabilities?.voice ? 'Voice' : '',
          n.capabilities?.sms ? 'SMS' : '',
          n.capabilities?.mms ? 'MMS' : '',
        ]
          .filter(Boolean)
          .join(', '),
        n.origin || '',
      ]);

      const csvContent = [headers, ...rows].map((row) => row.map((cell) => `"${cell}"`).join(',')).join('\n');

      // Download
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute(
        'download',
        `${subaccount?.friendlyName || 'subaccount'}-selected-numbers-${new Date().toISOString().split('T')[0]}.csv`
      );
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Export error:', err);
      setError('Failed to export selected numbers');
    } finally {
      setExporting(false);
    }
  };

  const handleExportCSV = async () => {
    try {
      setExporting(true);

      // Export with subaccount filter
      const params = new URLSearchParams();
      params.set('subaccount', sid!);

      const response = await fetchWithAuth(`/api/numbers/export/csv?${params}`);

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
      const filename = filenameMatch
        ? filenameMatch[1]
        : `${subaccount?.friendlyName || 'subaccount'}-phone-numbers-${new Date().toISOString().split('T')[0]}.csv`;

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
        <Spinner size="sizeIcon110" decorative={false} title="Loading subaccount details" />
      </Box>
    );
  }

  if (error) {
    return (
      <Box>
        <Button variant="secondary" onClick={() => navigate('/reports')}>
          <ArrowBackIcon decorative />
          Back to Reports
        </Button>
        <Card marginTop="space70">
          <Text as="p" color="colorTextError">
            Error: {error}
          </Text>
        </Card>
      </Box>
    );
  }

  if (!subaccount) return null;

  return (
    <Box>
      <Box marginBottom="space70">
        <Button variant="secondary" onClick={() => navigate('/reports')}>
          <ArrowBackIcon decorative />
          Back to Reports
        </Button>
      </Box>

      <Box display="flex" justifyContent="space-between" alignItems="center" marginBottom="space70">
        <Box>
          <Heading as="h1" variant="heading10">
            {subaccount.friendlyName}
          </Heading>
          <Text as="p" fontSize="fontSize20" color="colorTextWeak" fontFamily="fontFamilyCode">
            {subaccount.sid}
          </Text>
        </Box>
        <Box textAlign="right">
          <Badge as="span" variant={subaccount.status === 'active' ? 'success' : 'neutral'}>
            {subaccount.status}
          </Badge>
        </Box>
      </Box>

      <Stack orientation="vertical" spacing="space70">
        {/* Summary Card */}
        <Card>
          <Box display="flex" justifyContent="space-between" alignItems="center">
            <Text as="p" fontSize="fontSize30" fontWeight="fontWeightBold">
              Phone Numbers
            </Text>
            <Box display="flex" alignItems="center" columnGap="space50">
              <Text as="p" fontSize="fontSize60" fontWeight="fontWeightBold">
                {phoneNumbers.length.toLocaleString()}
              </Text>
              <Stack orientation="horizontal" spacing="space30">
                <Button
                  variant="primary"
                  onClick={handleConfigureAll}
                  disabled={phoneNumbers.length === 0}
                >
                  Configure All Numbers
                </Button>
                <Button
                  variant="secondary"
                  onClick={handleExportCSV}
                  loading={exporting}
                  disabled={exporting || phoneNumbers.length === 0}
                >
                  <DownloadIcon decorative />
                  Export CSV
                </Button>
              </Stack>
            </Box>
          </Box>
        </Card>

        {/* Phone Numbers Table */}
        <Card>
          {phoneNumbers.length === 0 ? (
            <Box padding="space80" textAlign="center">
              <Text as="p" color="colorTextWeak">
                No phone numbers found for this subaccount.
              </Text>
            </Box>
          ) : (
            <Table>
              <THead>
                <Tr>
                  <Th width="40px" textAlign="center">
                    <Checkbox
                      id="select-all"
                      checked={selection.isAllSelected}
                      indeterminate={selection.isIndeterminate}
                      onChange={handleSelectAll}
                      aria-label="Select all phone numbers"
                    />
                  </Th>
                  <Th>Phone Number</Th>
                  <Th>Friendly Name</Th>
                  <Th>Status</Th>
                  <Th>Capabilities</Th>
                  <Th>Type</Th>
                </Tr>
              </THead>
              <TBody>
                {phoneNumbers.map((number) => (
                  <Tr
                    key={number.sid}
                    backgroundColor={
                      selection.selectedIds.has(number.sid) ? 'colorBackgroundRowStriped' : undefined
                    }
                  >
                    <Td width="40px" textAlign="center">
                      <Checkbox
                        id={`select-${number.sid}`}
                        checked={selection.selectedIds.has(number.sid)}
                        onChange={() => handleToggleRow(number.sid)}
                        aria-label={`Select ${number.phoneNumber}`}
                      />
                    </Td>
                    <Td>
                      <Text
                        as="span"
                        fontFamily="fontFamilyCode"
                        fontSize="fontSize30"
                        fontWeight="fontWeightBold"
                        color="colorTextLink"
                        cursor="pointer"
                        _hover={{ textDecoration: 'underline' }}
                        onClick={() => setSelectedNumber(number)}
                      >
                        {number.phoneNumber}
                      </Text>
                    </Td>
                    <Td>
                      <Text as="span">{number.friendlyName || '-'}</Text>
                    </Td>
                    <Td>
                      <Badge as="span" variant={number.status === 'active' ? 'success' : 'neutral'}>
                        {number.status}
                      </Badge>
                    </Td>
                    <Td>
                      <Stack orientation="horizontal" spacing="space30">
                        {number.capabilities?.voice && <Badge as="span" variant="neutral">Voice</Badge>}
                        {number.capabilities?.sms && <Badge as="span" variant="neutral">SMS</Badge>}
                        {number.capabilities?.mms && <Badge as="span" variant="neutral">MMS</Badge>}
                        {!number.capabilities?.voice &&
                          !number.capabilities?.sms &&
                          !number.capabilities?.mms && <Text as="span" color="colorTextWeak">-</Text>}
                      </Stack>
                    </Td>
                    <Td>
                      <Text as="span" textTransform="capitalize">
                        {number.origin || '-'}
                      </Text>
                      {number.beta && (
                        <Badge as="span" variant="warning" marginLeft="space30">
                          Beta
                        </Badge>
                      )}
                    </Td>
                  </Tr>
                ))}
              </TBody>
            </Table>
          )}
        </Card>
      </Stack>

      {/* Bulk Action Bar */}
      {selection.selectedIds.size > 0 && (
        <BulkActionBar
          selectedCount={selection.selectedIds.size}
          onClear={handleClearSelection}
          onBulkEdit={handleBulkEdit}
          onBulkExport={handleBulkExport}
        />
      )}

      {/* Phone Number Configuration Modal */}
      <PhoneNumberModal
        number={selectedNumber}
        onClose={() => setSelectedNumber(null)}
        onUpdate={fetchSubaccountData}
      />

      {/* Bulk Edit Modal */}
      <BulkEditModal
        isOpen={isBulkEditOpen}
        selectedIds={Array.from(selection.selectedIds)}
        onClose={() => setIsBulkEditOpen(false)}
        onUpdate={() => {
          fetchSubaccountData();
          handleClearSelection();
        }}
      />

      {/* Confirmation Dialog for Configure All */}
      <AlertDialog
        heading="Configure All Phone Numbers?"
        isOpen={isConfirmDialogOpen}
        destructive={false}
        onConfirm={handleConfirmConfigureAll}
        onConfirmLabel="Continue"
        onDismiss={() => setIsConfirmDialogOpen(false)}
        onDismissLabel="Cancel"
      >
        <Text as="p" marginBottom="space50">
          You are about to configure <strong>all {phoneNumbers.length} phone numbers</strong> in the subaccount{' '}
          <strong>"{subaccount?.friendlyName}"</strong>.
        </Text>
        <Text as="p" marginBottom="space50">
          This will allow you to set Voice and SMS webhook URLs for all numbers at once.
        </Text>
        <Text as="p" color="colorTextWeak">
          You can choose to only update empty fields to avoid overwriting existing configurations.
        </Text>
      </AlertDialog>
    </Box>
  );
}
