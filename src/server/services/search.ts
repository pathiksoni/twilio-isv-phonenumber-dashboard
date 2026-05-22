import type { Database } from 'better-sqlite3';
import { getDatabaseService } from './database';
import { DEFAULT_CONFIG } from '../../shared/constants';
import type {
  SearchParams,
  SearchResult,
  PhoneNumberWithSubaccount,
  SearchType,
  PhoneCapabilities,
} from '../../shared/types';

export class SearchService {
  private db: Database;

  constructor() {
    const dbService = getDatabaseService();
    this.db = dbService.getDb();
  }

  /**
   * Main search method
   */
  public search(params: SearchParams): SearchResult {
    const {
      query,
      searchType = 'all',
      status,
      capabilities,
      subaccount,
      limit = DEFAULT_CONFIG.DEFAULT_SEARCH_LIMIT,
      offset = 0,
    } = params;

    // Validate and sanitize limit
    const safeLimit = Math.min(Math.max(1, limit), DEFAULT_CONFIG.MAX_SEARCH_LIMIT);

    // For phone number searches, try FTS5 first, then fallback to LIKE
    if (searchType === 'phone') {
      const normalized = query.replace(/\D/g, '');
      if (/^\d+$/.test(normalized) && normalized.length >= 3) {
        // Try FTS5 first
        try {
          const ftsResult = this.searchFTS5(params, safeLimit, offset);
          if (ftsResult.data.length > 0) {
            return ftsResult;
          }
        } catch (error) {
          // FTS5 failed, fall through to LIKE search
        }

        // Fallback to LIKE search for middle-of-string matching
        return this.searchPhoneLike(normalized, status, capabilities, subaccount, safeLimit, offset);
      }
    }

    // Use FTS5 for all other searches
    return this.searchFTS5(params, safeLimit, offset);
  }

  /**
   * FTS5 search (fast, prefix matching)
   */
  private searchFTS5(params: SearchParams, safeLimit: number, offset: number): SearchResult {
    const { query, searchType = 'all', status, capabilities, subaccount } = params;

    // Build FTS5 match query
    const matchQuery = this.buildMatchQuery(query, searchType);

    // Build SQL with filters
    let sql = `
      SELECT
        pn.sid,
        pn.phone_number as phoneNumber,
        pn.phone_number_normalized as phoneNumberNormalized,
        pn.friendly_name as friendlyName,
        sa.friendly_name as subaccountName,
        sa.sid as subaccountSid,
        pn.status,
        pn.capabilities,
        pn.beta,
        pn.created_at as createdAt,
        pn.updated_at as updatedAt,
        si.rank
      FROM search_index si
      JOIN phone_numbers pn ON si.phone_sid = pn.sid
      JOIN subaccounts sa ON pn.subaccount_sid = sa.sid
      WHERE search_index MATCH ?
    `;

    const queryParams: any[] = [matchQuery];

    // Add filters
    if (status) {
      sql += ` AND pn.status = ?`;
      queryParams.push(status);
    }

    if (capabilities) {
      sql += ` AND pn.capabilities LIKE ?`;
      queryParams.push(`%"${capabilities}":true%`);
    }

    if (subaccount) {
      sql += ` AND pn.subaccount_sid = ?`;
      queryParams.push(subaccount);
    }

    sql += ` ORDER BY si.rank LIMIT ? OFFSET ?`;
    queryParams.push(safeLimit, offset);

    // Execute query
    const results = this.db.prepare(sql).all(...queryParams) as any[];

    // Get total count (without pagination)
    const countSql = sql
      .replace(/SELECT .+ FROM/, 'SELECT COUNT(*) as count FROM')
      .replace(/ORDER BY .+ LIMIT .+ OFFSET .+/, '');
    const countParams = queryParams.slice(0, -2); // Remove limit and offset

    const countResult = this.db.prepare(countSql).get(...countParams) as
      | { count: number }
      | undefined;
    const total = countResult?.count || 0;

    // Parse capabilities JSON
    const data: PhoneNumberWithSubaccount[] = results.map((r) => ({
      ...r,
      capabilities: JSON.parse(r.capabilities) as PhoneCapabilities,
      beta: Boolean(r.beta),
    }));

    return {
      data,
      pagination: {
        total,
        limit: safeLimit,
        offset,
        hasMore: offset + safeLimit < total,
      },
    };
  }

  /**
   * LIKE search for phone numbers (slower, matches anywhere in string)
   */
  private searchPhoneLike(
    normalized: string,
    status?: string,
    capabilities?: string,
    subaccount?: string,
    limit?: number,
    offset?: number
  ): SearchResult {
    let sql = `
      SELECT
        pn.sid,
        pn.phone_number as phoneNumber,
        pn.phone_number_normalized as phoneNumberNormalized,
        pn.friendly_name as friendlyName,
        sa.friendly_name as subaccountName,
        sa.sid as subaccountSid,
        pn.status,
        pn.capabilities,
        pn.beta,
        pn.created_at as createdAt,
        pn.updated_at as updatedAt
      FROM phone_numbers pn
      JOIN subaccounts sa ON pn.subaccount_sid = sa.sid
      WHERE pn.phone_number_normalized LIKE ?
    `;

    const queryParams: any[] = [`%${normalized}%`];

    // Add filters
    if (status) {
      sql += ` AND pn.status = ?`;
      queryParams.push(status);
    }

    if (capabilities) {
      sql += ` AND pn.capabilities LIKE ?`;
      queryParams.push(`%"${capabilities}":true%`);
    }

    if (subaccount) {
      sql += ` AND pn.subaccount_sid = ?`;
      queryParams.push(subaccount);
    }

    sql += ` ORDER BY pn.phone_number LIMIT ? OFFSET ?`;
    queryParams.push(limit, offset);

    // Execute query
    const results = this.db.prepare(sql).all(...queryParams) as any[];

    // Get total count
    const countSql = sql
      .replace(/SELECT .+ FROM/, 'SELECT COUNT(*) as count FROM')
      .replace(/ORDER BY .+ LIMIT .+ OFFSET .+/, '');
    const countParams = queryParams.slice(0, -2);

    const countResult = this.db.prepare(countSql).get(...countParams) as
      | { count: number }
      | undefined;
    const total = countResult?.count || 0;

    // Parse capabilities JSON
    const data: PhoneNumberWithSubaccount[] = results.map((r) => ({
      ...r,
      capabilities: JSON.parse(r.capabilities) as PhoneCapabilities,
      beta: Boolean(r.beta),
    }));

    return {
      data,
      pagination: {
        total,
        limit: limit || 50,
        offset: offset || 0,
        hasMore: (offset || 0) + (limit || 50) < total,
      },
    };
  }

  /**
   * Build FTS5 MATCH query based on search type
   */
  private buildMatchQuery(searchTerm: string, searchType: SearchType): string {
    // Clean and validate input
    const cleaned = searchTerm.trim();
    if (!cleaned) {
      throw new Error('Search term cannot be empty');
    }

    // Normalize phone number input (remove +, -, spaces, parentheses)
    const normalizedPhone = cleaned.replace(/[\+\-\s\(\)]/g, '');
    const isPhoneNumber = /^\d+$/.test(normalizedPhone);

    switch (searchType) {
      case 'phone':
        return this.buildPhoneQuery(cleaned, normalizedPhone, isPhoneNumber);

      case 'phone_name':
        return this.buildPhoneNameQuery(cleaned);

      case 'subaccount_name':
        return this.buildSubaccountNameQuery(cleaned);

      case 'all':
      default:
        return this.buildUnifiedQuery(cleaned);
    }
  }

  /**
   * Build phone number search query
   */
  private buildPhoneQuery(
    original: string,
    normalized: string,
    isPhoneNumber: boolean
  ): string {
    if (original.startsWith('+')) {
      // Exact match for E.164 format
      return `phone_number:"${this.escapeFTS(original)}"`;
    } else if (isPhoneNumber) {
      // Partial match on normalized digits
      return `phone_number_normalized:${this.escapeFTS(normalized)}*`;
    } else {
      throw new Error('Invalid phone number format. Use digits only or E.164 format (+1234...)');
    }
  }

  /**
   * Build phone friendly name search query
   */
  private buildPhoneNameQuery(searchTerm: string): string {
    const words = searchTerm
      .split(/\s+/)
      .filter((w) => w.length > 0)
      .map((w) => `phone_friendly_name:${this.escapeFTS(w)}*`);

    if (words.length === 0) {
      throw new Error('Search term cannot be empty');
    }

    return words.join(' AND ');
  }

  /**
   * Build subaccount friendly name search query
   */
  private buildSubaccountNameQuery(searchTerm: string): string {
    const words = searchTerm
      .split(/\s+/)
      .filter((w) => w.length > 0)
      .map((w) => `subaccount_friendly_name:${this.escapeFTS(w)}*`);

    if (words.length === 0) {
      throw new Error('Search term cannot be empty');
    }

    return words.join(' AND ');
  }

  /**
   * Build unified search query (all fields)
   */
  private buildUnifiedQuery(searchTerm: string): string {
    const words = searchTerm
      .split(/\s+/)
      .filter((w) => w.length > 0)
      .map((w) => `${this.escapeFTS(w)}*`);

    if (words.length === 0) {
      throw new Error('Search term cannot be empty');
    }

    return words.join(' AND ');
  }

  /**
   * Escape special FTS5 characters
   * FTS5 special characters: " * + - ( ) AND OR NOT
   */
  private escapeFTS(str: string): string {
    // Escape double quotes by doubling them (standard FTS5 escaping inside quoted strings)
    // Remove other special FTS5 operators that could cause syntax errors
    return str
      .replace(/"/g, '""')  // Escape quotes by doubling them
      .replace(/[+\-()]/g, ' ');  // Replace operators with spaces
  }

  /**
   * Search by exact phone number (non-FTS helper method)
   */
  public searchByExactPhone(phoneNumber: string): PhoneNumberWithSubaccount | undefined {
    const stmt = this.db.prepare(`
      SELECT
        pn.sid,
        pn.phone_number as phoneNumber,
        pn.phone_number_normalized as phoneNumberNormalized,
        pn.friendly_name as friendlyName,
        sa.friendly_name as subaccountName,
        sa.sid as subaccountSid,
        pn.status,
        pn.capabilities,
        pn.beta,
        pn.created_at as createdAt,
        pn.updated_at as updatedAt
      FROM phone_numbers pn
      JOIN subaccounts sa ON pn.subaccount_sid = sa.sid
      WHERE pn.phone_number = ?
    `);

    const result = stmt.get(phoneNumber) as any;
    if (!result) return undefined;

    return {
      ...result,
      capabilities: JSON.parse(result.capabilities) as PhoneCapabilities,
      beta: Boolean(result.beta),
    };
  }

  /**
   * Get search suggestions (for autocomplete)
   */
  public getSearchSuggestions(partial: string, limit: number = 10): string[] {
    // This could be enhanced to return smart suggestions
    // For now, return phone numbers that start with the partial string
    const normalized = partial.replace(/\D/g, '');

    if (normalized.length === 0) return [];

    const stmt = this.db.prepare(`
      SELECT DISTINCT phone_number as phoneNumber
      FROM phone_numbers
      WHERE phone_number_normalized LIKE ?
      LIMIT ?
    `);

    const results = stmt.all(`${normalized}%`, limit) as Array<{ phoneNumber: string }>;
    return results.map((r) => r.phoneNumber);
  }

  /**
   * Export search results (for large exports)
   */
  public exportSearch(params: SearchParams): PhoneNumberWithSubaccount[] {
    // Remove pagination for export
    const exportParams = { ...params, limit: DEFAULT_CONFIG.MAX_EXPORT_SIZE, offset: 0 };
    const result = this.search(exportParams);
    return result.data;
  }
}

// Singleton instance
let searchInstance: SearchService | null = null;

export function getSearchService(): SearchService {
  if (!searchInstance) {
    searchInstance = new SearchService();
  }
  return searchInstance;
}
