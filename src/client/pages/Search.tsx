import { useState } from 'react';
import { Box } from '@twilio-paste/core/box';
import { Heading } from '@twilio-paste/core/heading';
import { Card } from '@twilio-paste/core/card';
import { Input } from '@twilio-paste/core/input';
import { Label } from '@twilio-paste/core/label';
import { Button } from '@twilio-paste/core/button';
import { Checkbox } from '@twilio-paste/core/checkbox';
import { Table, THead, TBody, Tr, Th, Td } from '@twilio-paste/core/table';
import { Stack } from '@twilio-paste/core/stack';
import { Text } from '@twilio-paste/core/text';
import { Spinner } from '@twilio-paste/core/spinner';
import { SearchIcon } from '@twilio-paste/icons/esm/SearchIcon';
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
  subaccountSid: string;
  subaccountName: string;
  capabilities?: {
    sms?: boolean;
    voice?: boolean;
    mms?: boolean;
  };
}

interface SearchResult {
  data: PhoneNumber[];
  pagination: {
    total: number;
    limit: number;
    offset: number;
    hasMore: boolean;
  };
}

interface SelectionState {
  selectedIds: Set<string>;
  isAllSelected: boolean;
  isIndeterminate: boolean;
}

export function Search() {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<SearchResult | null>(null);
  const [exporting, setExporting] = useState(false);
  const [selectedNumber, setSelectedNumber] = useState<PhoneNumber | null>(null);
  const [selection, setSelection] = useState<SelectionState>({
    selectedIds: new Set(),
    isAllSelected: false,
    isIndeterminate: false,
  });
  const [isBulkEditOpen, setIsBulkEditOpen] = useState(false);

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    try {
      setLoading(true);
      setError(null);

      const params = new URLSearchParams();
      if (query) params.set('q', query);

      const response = await fetchWithAuth(`/api/numbers?${params}`);
      if (!response.ok) throw new Error('Search failed');

      const result = await response.json();

      // Backend returns { success: true, data: { data: [...], pagination: {...} } }
      setResults(result.data);

      // Clear selection when results change
      handleClearSelection();
    } catch (err) {
      console.error('Search error:', err);
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  const handleToggleRow = (sid: string) => {
    setSelection((prev) => {
      const newSelection = new Set(prev.selectedIds);
      if (newSelection.has(sid)) {
        newSelection.delete(sid);
      } else {
        newSelection.add(sid);
      }

      const newIsAllSelected = newSelection.size === results!.data.length && results!.data.length > 0;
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
        selectedIds: new Set(results!.data.map((n) => n.sid)),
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

  const handleBulkExport = async () => {
    try {
      setExporting(true);

      // Get selected numbers' data for export
      const selectedNumbers = results!.data.filter((n) => selection.selectedIds.has(n.sid));

      // Build CSV content
      const headers = ['Phone Number', 'Friendly Name', 'SID', 'Status', 'Subaccount', 'Capabilities'];
      const rows = selectedNumbers.map((n) => [
        n.phoneNumber,
        n.friendlyName || '',
        n.sid,
        n.status,
        n.subaccountName,
        [
          n.capabilities?.voice ? 'Voice' : '',
          n.capabilities?.sms ? 'SMS' : '',
          n.capabilities?.mms ? 'MMS' : '',
        ]
          .filter(Boolean)
          .join(', '),
      ]);

      const csvContent = [headers, ...rows].map((row) => row.map((cell) => `"${cell}"`).join(',')).join('\n');

      // Download
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `selected-phone-numbers-${new Date().toISOString().split('T')[0]}.csv`);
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

      // Build query params for export (same as search)
      const params = new URLSearchParams();
      if (query) params.set('q', query);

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
        : `twilio-phone-numbers-${new Date().toISOString().split('T')[0]}.csv`;

      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Export error:', err);
      setError('Failed to export CSV');
    } finally {
      setExporting(false);
    }
  };

  return (
    <Box>
      <Heading as="h1" variant="heading10" marginBottom="space70">
        Search Phone Numbers
      </Heading>

      <Card marginBottom="space70">
        <form onSubmit={handleSearch}>
          <Stack orientation="vertical" spacing="space50">
            <Box>
              <Label htmlFor="search-query">Search Query</Label>
              <Input
                id="search-query"
                type="text"
                placeholder="Enter phone number, friendly name, or subaccount name..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <Text as="p" color="colorTextWeak" fontSize="fontSize20" marginTop="space20">
                Search by phone number (partial or full), phone friendly name, or subaccount name
              </Text>
            </Box>
            <Box>
              <Button variant="primary" type="submit" disabled={loading}>
                <SearchIcon decorative />
                {loading ? 'Searching...' : 'Search'}
              </Button>
            </Box>
          </Stack>
        </form>
      </Card>

      {loading && (
        <Box display="flex" justifyContent="center" padding="space100">
          <Spinner size="sizeIcon110" decorative={false} title="Searching" />
        </Box>
      )}

      {error && (
        <Card>
          <Text as="p" color="colorTextError">
            Error: {error}
          </Text>
        </Card>
      )}

      {results && !loading && (
        <Card>
          <Box display="flex" justifyContent="space-between" alignItems="center" marginBottom="space50">
            <Text as="p" fontSize="fontSize30" color="colorTextWeak">
              Found {results.pagination.total.toLocaleString()} result
              {results.pagination.total !== 1 ? 's' : ''}
            </Text>
            <Button
              variant="secondary"
              onClick={handleExportCSV}
              loading={exporting}
              disabled={exporting || results.data.length === 0}
            >
              <DownloadIcon decorative />
              Export CSV
            </Button>
          </Box>

          {results.data.length > 0 ? (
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
                  <Th>Subaccount</Th>
                  <Th>Status</Th>
                  <Th>Capabilities</Th>
                </Tr>
              </THead>
              <TBody>
                {results.data.map((number) => (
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
                        color="colorTextLink"
                        cursor="pointer"
                        _hover={{ textDecoration: 'underline' }}
                        onClick={() => setSelectedNumber(number)}
                      >
                        {number.phoneNumber}
                      </Text>
                    </Td>
                    <Td>{number.friendlyName || '-'}</Td>
                    <Td>
                      <Box>
                        <Text as="p">{number.subaccountName || '-'}</Text>
                        <Text as="p" fontSize="fontSize20" color="colorTextWeak" fontFamily="fontFamilyCode">
                          {number.subaccountSid}
                        </Text>
                      </Box>
                    </Td>
                    <Td>{number.status}</Td>
                    <Td>
                      <Stack orientation="horizontal" spacing="space30">
                        {number.capabilities?.sms && <Text as="span">SMS</Text>}
                        {number.capabilities?.voice && <Text as="span">Voice</Text>}
                        {number.capabilities?.mms && <Text as="span">MMS</Text>}
                      </Stack>
                    </Td>
                  </Tr>
                ))}
              </TBody>
            </Table>
          ) : (
            <Text as="p" color="colorTextWeak">
              No results found
            </Text>
          )}
        </Card>
      )}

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
        onUpdate={() => handleSearch()}
      />

      {/* Bulk Edit Modal */}
      <BulkEditModal
        isOpen={isBulkEditOpen}
        selectedIds={Array.from(selection.selectedIds)}
        onClose={() => setIsBulkEditOpen(false)}
        onUpdate={() => {
          handleSearch();
          handleClearSelection();
        }}
      />
    </Box>
  );
}
