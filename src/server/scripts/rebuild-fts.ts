import { getDatabaseService } from '../services/database';

/**
 * Rebuild FTS5 search index
 * This script manually populates the search_index from phone_numbers table
 */

async function rebuildFTSIndex() {
  try {
    console.log('Starting FTS5 index rebuild...');

    const db = getDatabaseService();
    const database = db.getDb();

    // Clear existing search index
    console.log('Clearing existing search index...');
    database.prepare('DELETE FROM search_index').run();

    // Populate search index from phone_numbers
    console.log('Populating search index...');
    const insertStmt = database.prepare(`
      INSERT INTO search_index (
        phone_number,
        phone_number_normalized,
        phone_friendly_name,
        subaccount_friendly_name,
        phone_sid
      )
      SELECT
        pn.phone_number,
        pn.phone_number_normalized,
        pn.friendly_name,
        sa.friendly_name,
        pn.sid
      FROM phone_numbers pn
      JOIN subaccounts sa ON pn.subaccount_sid = sa.sid
    `);

    const result = insertStmt.run();
    console.log(`✅ Rebuilt FTS5 index with ${result.changes} phone numbers`);

    // Get counts
    const phoneCount = database
      .prepare('SELECT COUNT(*) as count FROM phone_numbers')
      .get() as { count: number };
    const indexCount = database
      .prepare('SELECT COUNT(*) as count FROM search_index')
      .get() as { count: number };

    console.log(`\nVerification:`);
    console.log(`  Phone numbers in database: ${phoneCount.count}`);
    console.log(`  Phone numbers in search index: ${indexCount.count}`);

    if (phoneCount.count === indexCount.count) {
      console.log(`\n✅ Success! Search index is complete.`);
    } else {
      console.log(`\n⚠️  Warning: Counts don't match. Some numbers may be missing.`);
    }

    process.exit(0);
  } catch (error) {
    console.error('❌ Failed to rebuild FTS5 index:', error);
    process.exit(1);
  }
}

rebuildFTSIndex();
