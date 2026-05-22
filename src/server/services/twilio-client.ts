import Twilio from 'twilio';
import type { TwilioCredentials, PhoneCapabilities } from '../../shared/types';
import { getCredentials } from './encryption';

export interface TwilioSubaccount {
  sid: string;
  friendlyName: string;
  status: string;
  dateCreated: Date;
  dateUpdated: Date;
}

export interface TwilioPhoneNumber {
  sid: string;
  phoneNumber: string;
  friendlyName: string | null;
  accountSid: string;
  capabilities: PhoneCapabilities;
  status?: string;
  addressRequirements?: string;
  beta?: boolean;
  origin?: string;
  dateCreated: Date;
  dateUpdated: Date;
}

export class TwilioApiError extends Error {
  constructor(
    message: string,
    public code?: number,
    public moreInfo?: string
  ) {
    super(message);
    this.name = 'TwilioApiError';
  }
}

export class TwilioClient {
  private client: Twilio.Twilio | null = null;
  private credentials: TwilioCredentials | null = null;

  /**
   * Initialize Twilio client with credentials
   */
  public async initialize(credentials?: TwilioCredentials): Promise<void> {
    // Use provided credentials or load from storage
    this.credentials = credentials || getCredentials();

    if (!this.credentials) {
      throw new TwilioApiError('No Twilio credentials available. Please save credentials first.');
    }

    this.client = Twilio(this.credentials.accountSid, this.credentials.authToken);
    console.log('Twilio client initialized');
  }

  /**
   * Verify credentials by making a test API call
   */
  public async verifyCredentials(credentials: TwilioCredentials): Promise<boolean> {
    try {
      const testClient = Twilio(credentials.accountSid, credentials.authToken);

      // Test by fetching account info
      await testClient.api.v2010.accounts(credentials.accountSid).fetch();

      return true;
    } catch (error: any) {
      if (error.code === 20003) {
        // Authentication error
        throw new TwilioApiError('Invalid Twilio credentials', 20003);
      }
      throw new TwilioApiError(
        error.message || 'Failed to verify credentials',
        error.code,
        error.moreInfo
      );
    }
  }

  /**
   * Ensure client is initialized
   */
  private ensureInitialized(): void {
    if (!this.client || !this.credentials) {
      throw new TwilioApiError('Twilio client not initialized. Call initialize() first.');
    }
  }

  /**
   * Get main account SID
   */
  public getAccountSid(): string {
    this.ensureInitialized();
    return this.credentials!.accountSid;
  }

  /**
   * Fetch all subaccounts (paginated)
   */
  public async fetchSubaccounts(): Promise<TwilioSubaccount[]> {
    this.ensureInitialized();

    try {
      const subaccounts: TwilioSubaccount[] = [];

      // Fetch main account first
      const mainAccount = await this.client!.api.v2010
        .accounts(this.credentials!.accountSid)
        .fetch();

      subaccounts.push({
        sid: mainAccount.sid,
        friendlyName: mainAccount.friendlyName || 'Main Account',
        status: mainAccount.status,
        dateCreated: mainAccount.dateCreated,
        dateUpdated: mainAccount.dateUpdated,
      });

      // Fetch all subaccounts
      let page: any = await this.client!.api.v2010.accounts.page({ pageSize: 100 });

      while (page && page.instances && page.instances.length > 0) {
        for (const account of page.instances) {
          // Skip main account (already added)
          if (account.sid === this.credentials!.accountSid) {
            continue;
          }

          subaccounts.push({
            sid: account.sid,
            friendlyName: account.friendlyName || account.sid,
            status: account.status,
            dateCreated: account.dateCreated,
            dateUpdated: account.dateUpdated,
          });
        }

        // Check if there's a next page
        if (!page.nextPageUrl) {
          break;
        }

        const nextPage = await page.nextPage();
        if (!nextPage) break;
        page = nextPage;
      }

      console.log(`Fetched ${subaccounts.length} subaccounts`);
      return subaccounts;
    } catch (error: any) {
      throw new TwilioApiError(
        `Failed to fetch subaccounts: ${error.message}`,
        error.code,
        error.moreInfo
      );
    }
  }

  /**
   * Fetch phone numbers for a specific subaccount
   */
  public async fetchPhoneNumbers(subaccountSid: string): Promise<TwilioPhoneNumber[]> {
    this.ensureInitialized();

    try {
      const phoneNumbers: TwilioPhoneNumber[] = [];

      // Use the subaccount context
      const accountContext = this.client!.api.v2010.accounts(subaccountSid);

      let page: any = await accountContext.incomingPhoneNumbers.page({ pageSize: 100 });

      while (page && page.instances && page.instances.length > 0) {
        for (const number of page.instances) {
          phoneNumbers.push({
            sid: number.sid,
            phoneNumber: number.phoneNumber,
            friendlyName: number.friendlyName || null,
            accountSid: number.accountSid,
            capabilities: {
              voice: number.capabilities.voice || false,
              sms: number.capabilities.sms || false,
              mms: number.capabilities.mms || false,
              fax: number.capabilities.fax || false,
            },
            status: number.status,
            addressRequirements: number.addressRequirements,
            beta: number.beta || false,
            origin: number.origin,
            dateCreated: number.dateCreated,
            dateUpdated: number.dateUpdated,
          });
        }

        // Check if there's a next page
        if (!page.nextPageUrl) {
          break;
        }

        const nextPage = await page.nextPage();
        if (!nextPage) break;
        page = nextPage;
      }

      return phoneNumbers;
    } catch (error: any) {
      // If it's a 404, the subaccount might not exist or have no numbers
      if (error.code === 20404) {
        console.warn(`Subaccount ${subaccountSid} not found or has no numbers`);
        return [];
      }

      throw new TwilioApiError(
        `Failed to fetch phone numbers for ${subaccountSid}: ${error.message}`,
        error.code,
        error.moreInfo
      );
    }
  }

  /**
   * Fetch phone numbers updated since a specific date (for delta sync)
   */
  public async fetchPhoneNumbersSince(
    subaccountSid: string,
    since: Date
  ): Promise<TwilioPhoneNumber[]> {
    this.ensureInitialized();

    try {
      const phoneNumbers: TwilioPhoneNumber[] = [];

      // Twilio doesn't support DateUpdated filter directly in the SDK
      // We'll fetch all and filter locally (for now)
      // In production, you might want to use the REST API directly with filters
      const allNumbers = await this.fetchPhoneNumbers(subaccountSid);

      // Filter by date
      for (const number of allNumbers) {
        if (number.dateUpdated >= since) {
          phoneNumbers.push(number);
        }
      }

      return phoneNumbers;
    } catch (error: any) {
      throw new TwilioApiError(
        `Failed to fetch updated phone numbers: ${error.message}`,
        error.code,
        error.moreInfo
      );
    }
  }

  /**
   * Update phone number configuration
   */
  public async updatePhoneNumber(
    accountSid: string,
    phoneSid: string,
    updates: {
      friendlyName?: string;
      voiceUrl?: string;
      voiceMethod?: 'GET' | 'POST';
      voiceFallbackUrl?: string;
      voiceFallbackMethod?: 'GET' | 'POST';
      smsUrl?: string;
      smsMethod?: 'GET' | 'POST';
      smsFallbackUrl?: string;
      smsFallbackMethod?: 'GET' | 'POST';
      statusCallback?: string;
      statusCallbackMethod?: 'GET' | 'POST';
    }
  ): Promise<any> {
    this.ensureInitialized();

    try {
      const updatedNumber = await this.client!.api.v2010
        .accounts(accountSid)
        .incomingPhoneNumbers(phoneSid)
        .update(updates);

      return {
        sid: updatedNumber.sid,
        phoneNumber: updatedNumber.phoneNumber,
        friendlyName: updatedNumber.friendlyName || null,
        accountSid: updatedNumber.accountSid,
        capabilities: {
          voice: updatedNumber.capabilities.voice || false,
          sms: updatedNumber.capabilities.sms || false,
          mms: updatedNumber.capabilities.mms || false,
          fax: updatedNumber.capabilities.fax || false,
        },
        status: updatedNumber.status,
        addressRequirements: updatedNumber.addressRequirements,
        beta: updatedNumber.beta || false,
        origin: updatedNumber.origin,
        voiceUrl: updatedNumber.voiceUrl,
        voiceMethod: updatedNumber.voiceMethod,
        voiceFallbackUrl: updatedNumber.voiceFallbackUrl,
        voiceFallbackMethod: updatedNumber.voiceFallbackMethod,
        smsUrl: updatedNumber.smsUrl,
        smsMethod: updatedNumber.smsMethod,
        smsFallbackUrl: updatedNumber.smsFallbackUrl,
        smsFallbackMethod: updatedNumber.smsFallbackMethod,
        statusCallback: updatedNumber.statusCallback,
        statusCallbackMethod: updatedNumber.statusCallbackMethod,
        dateCreated: updatedNumber.dateCreated,
        dateUpdated: updatedNumber.dateUpdated,
      };
    } catch (error: any) {
      throw new TwilioApiError(
        `Failed to update phone number ${phoneSid}: ${error.message}`,
        error.code,
        error.moreInfo
      );
    }
  }

  /**
   * Get account information
   */
  public async getAccountInfo() {
    this.ensureInitialized();

    try {
      const account = await this.client!.api.v2010
        .accounts(this.credentials!.accountSid)
        .fetch();

      return {
        sid: account.sid,
        friendlyName: account.friendlyName,
        status: account.status,
        type: account.type,
        dateCreated: account.dateCreated,
        dateUpdated: account.dateUpdated,
      };
    } catch (error: any) {
      throw new TwilioApiError(
        `Failed to fetch account info: ${error.message}`,
        error.code,
        error.moreInfo
      );
    }
  }
}

// Singleton instance
let twilioClientInstance: TwilioClient | null = null;

export function getTwilioClient(): TwilioClient {
  if (!twilioClientInstance) {
    twilioClientInstance = new TwilioClient();
  }
  return twilioClientInstance;
}

export function resetTwilioClient(): void {
  twilioClientInstance = null;
}
