/**
 * CSV Export Utility
 * Converts data to CSV format with proper escaping
 */

export interface CSVOptions {
  headers?: string[];
  delimiter?: string;
  includeHeaders?: boolean;
}

/**
 * Escape CSV field value
 * Handles special characters: quotes, commas, newlines
 */
export function escapeCSVField(field: any): string {
  if (field === null || field === undefined) {
    return '';
  }

  const stringField = String(field);

  // If field contains comma, quote, or newline, wrap in quotes and escape internal quotes
  if (
    stringField.includes(',') ||
    stringField.includes('"') ||
    stringField.includes('\n') ||
    stringField.includes('\r')
  ) {
    return `"${stringField.replace(/"/g, '""')}"`;
  }

  return stringField;
}

/**
 * Convert array of objects to CSV string
 */
export function arrayToCSV(data: any[], options: CSVOptions = {}): string {
  if (!data || data.length === 0) {
    return '';
  }

  const {
    headers = Object.keys(data[0]),
    delimiter = ',',
    includeHeaders = true,
  } = options;

  const lines: string[] = [];

  // Add header row
  if (includeHeaders) {
    lines.push(headers.map(escapeCSVField).join(delimiter));
  }

  // Add data rows
  for (const row of data) {
    const values = headers.map((header) => {
      const value = row[header];
      return escapeCSVField(value);
    });
    lines.push(values.join(delimiter));
  }

  return lines.join('\n');
}

/**
 * Convert subaccounts data to CSV format
 */
export function subaccountsToCSV(subaccounts: any[]): string {
  const headers = [
    'Rank',
    'Account SID',
    'Account Name',
    'Status',
    'Phone Numbers',
    'Percentage',
    'Parent Account SID',
  ];

  const totalNumbers = subaccounts.reduce((sum, acc) => sum + acc.numberCount, 0);

  const csvData = subaccounts.map((subaccount, index) => {
    const percentage =
      totalNumbers > 0
        ? ((subaccount.numberCount / totalNumbers) * 100).toFixed(2)
        : '0.00';

    return {
      Rank: index + 1,
      'Account SID': subaccount.sid,
      'Account Name': subaccount.friendlyName,
      Status: subaccount.status,
      'Phone Numbers': subaccount.numberCount,
      Percentage: `${percentage}%`,
      'Parent Account SID': subaccount.parentAccountSid || '',
    };
  });

  return arrayToCSV(csvData, { headers });
}

/**
 * Convert phone numbers data to CSV format
 */
export function phoneNumbersToCSV(phoneNumbers: any[]): string {
  const headers = [
    'Phone Number',
    'Friendly Name',
    'SID',
    'Status',
    'Subaccount Name',
    'Subaccount SID',
    'Voice',
    'SMS',
    'MMS',
    'FAX',
    'Type/Origin',
    'Beta',
  ];

  const csvData = phoneNumbers.map((number) => ({
    'Phone Number': number.phoneNumber,
    'Friendly Name': number.friendlyName || '',
    SID: number.sid,
    Status: number.status,
    'Subaccount Name': number.subaccountName || '',
    'Subaccount SID': number.subaccountSid,
    Voice: number.capabilities?.voice ? 'Yes' : 'No',
    SMS: number.capabilities?.sms ? 'Yes' : 'No',
    MMS: number.capabilities?.mms ? 'Yes' : 'No',
    FAX: number.capabilities?.fax ? 'Yes' : 'No',
    'Type/Origin': number.origin || '',
    Beta: number.beta ? 'Yes' : 'No',
  }));

  return arrayToCSV(csvData, { headers });
}

/**
 * Generate filename with timestamp
 */
export function generateCSVFilename(prefix: string): string {
  const date = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
  return `${prefix}-${date}.csv`;
}
