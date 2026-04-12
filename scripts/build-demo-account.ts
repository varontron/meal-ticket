#!/usr/bin/env tsx
/**
 * Demo Account Builder Script
 * 
 * Creates a realistic demo account with:
 * - Accounts (checking and savings)
 * - Categories (from source account, with mortgage -> rent mapping)
 * - Historical transactions (past 6-12 months) for recurring pattern detection
 * - Budgets (50% of recurring expenses)
 * 
 * Usage:
 *   tsx scripts/build-demo-account.ts [--dry-run]
 * 
 * Environment variables:
 *   SOURCE_API_KEY - API key for source account (default: 5d4e9676b1e186c5c690b39f27c7d938c83eb8e37be73e0e66)
 *   TARGET_API_KEY - API key for target/demo account (default: 5e62f3c992c8f2392021dc034dd1e27f16b75f13a8c486bef3)
 */

import { LunchMoneyAPI } from '../src/shared/api/lunchMoney';
import { LunchMoneyAPIWrite } from './lunchMoneyWrite';
import type { Category } from '../src/shared/types/category';
import type { Asset } from '../src/shared/types/asset';

const SOURCE_API_KEY = process.env.SOURCE_API_KEY || '9ac28eae68e69b26a1e2e79381c84348073e07fd85d5f11cd4';
const TARGET_API_KEY = process.env.TARGET_API_KEY || '5e62f3c992c8f2392021dc034dd1e27f16b75f13a8c486bef3';

const DRY_RUN = process.argv.includes('--dry-run');

// Financial parameters
const MONTHLY_INCOME = 3768; // $45,210 annual / 12
const MONTHLY_EXPENSES = 3380;
const STARTING_BALANCE = 6760; // 2 months of expenses

// Recurring expenses (monthly)
const RECURRING_EXPENSES = {
  rent: { amount: 1200, dayOfMonth: 1, payee: 'Landlord' },
  utilities: { amount: 150, dayOfMonth: 5, payee: 'Utility Company' },
  mobilePhone: { amount: 80, dayOfMonth: 15, payee: 'Mobile Carrier' },
  studentLoans: { amount: 300, dayOfMonth: 1, payee: 'Student Loan Servicer' },
  entertainment: { amount: 200, dayOfMonth: 20, payee: 'Entertainment' },
  restaurants: { amount: 250, dayOfMonth: 10, payee: 'Restaurants' },
  groceries: { amount: 500, weekly: true, payee: 'Grocery Store' }, // Weekly
  transportation: { amount: 300, dayOfMonth: 15, payee: 'Transportation' },
  insurance: { amount: 200, dayOfMonth: 1, payee: 'Insurance Company' },
  other: { amount: 200, dayOfMonth: 25, payee: 'Other Expenses' },
};

// Budget amounts (50% of recurring expenses)
const BUDGET_AMOUNTS = {
  rent: 600,
  utilities: 75,
  studentLoans: 150,
  entertainment: 100,
  restaurants: 125,
  groceries: 250,
  transportation: 150,
  insurance: 100,
  other: 100,
};

interface CreatedResources {
  checkingAccountId?: number;
  savingsAccountId?: number;
  categoryMap: Map<string, number>; // category name -> category id
  incomeCategoryId?: number;
  transactionIds: number[];
  budgetIds: number[];
}

async function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function fetchSourceAccountData(sourceApi: LunchMoneyAPI): Promise<{
  categories: Category[];
  categoryMap: Map<string, number>;
  incomeCategoryId?: number;
}> {
  console.log('📥 Fetching source account data...');
  
  const categories = await sourceApi.getCategories();
  console.log(`   Found ${categories.length} categories`);
  
  const categoryMap = new Map<string, number>();
  let incomeCategoryId: number | undefined;
  
  for (const category of categories) {
    // Skip category groups - they can't be assigned to transactions
    if (category.is_group) {
      continue;
    }
    
    categoryMap.set(category.name.toLowerCase(), category.id);
    
    // Find income category
    if (category.is_income && !incomeCategoryId) {
      incomeCategoryId = category.id;
    }
    
    // Map mortgage to rent
    if (category.name.toLowerCase().includes('mortgage')) {
      categoryMap.set('rent', category.id);
    }
  }
  
  // Ensure rent category exists (use mortgage category if found, or create mapping)
  if (!categoryMap.has('rent') && categoryMap.has('mortgage')) {
    const mortgageId = categoryMap.get('mortgage')!;
    categoryMap.set('rent', mortgageId);
  }
  
  console.log(`   Income category ID: ${incomeCategoryId || 'not found'}`);
  console.log(`   Category map created with ${categoryMap.size} entries`);
  
  return { categories, categoryMap, incomeCategoryId };
}

async function createAccounts(targetApi: LunchMoneyAPI): Promise<{
  checkingAccountId?: number;
  savingsAccountId?: number;
}> {
  console.log('💳 Creating accounts...');
  
  const accounts: { checkingAccountId?: number; savingsAccountId?: number } = {};
  
  if (DRY_RUN) {
    console.log('   [DRY RUN] Would create checking account with balance:', STARTING_BALANCE);
    console.log('   [DRY RUN] Would create savings account with balance: 1000');
    return accounts;
  }
  
  try {
    // Create checking account
    const checkingAccount = await targetApi.createAsset({
      type_name: 'cash',
      subtype_name: 'checking',
      name: 'Demo Checking Account',
      balance: STARTING_BALANCE.toFixed(2),
      balance_as_of: new Date().toISOString().split('T')[0],
      exclude_transactions: false,
    });
    if (!checkingAccount || !checkingAccount.id) {
      console.error('   ✗ Failed to create checking account. Response:', JSON.stringify(checkingAccount, null, 2));
      throw new Error('Failed to create checking account');
    }
    accounts.checkingAccountId = checkingAccount.id;
    console.log(`   ✓ Created checking account (ID: ${checkingAccount.id})`);
    
    await sleep(500); // Rate limiting
    
    // Create savings account
    const savingsAccount = await targetApi.createAsset({
      type_name: 'cash',
      subtype_name: 'savings',
      name: 'Demo Savings Account',
      balance: '1000.00',
      balance_as_of: new Date().toISOString().split('T')[0],
      exclude_transactions: false,
    });
    accounts.savingsAccountId = savingsAccount.id;
    console.log(`   ✓ Created savings account (ID: ${savingsAccount.id})`);
    
    await sleep(500);
  } catch (error) {
    console.error('   ✗ Error creating accounts:', error);
    throw error;
  }
  
  return accounts;
}

async function ensureCategories(
  targetApi: LunchMoneyAPI,
  sourceCategories: Category[],
  categoryMap: Map<string, number>
): Promise<Map<string, number>> {
  console.log('📁 Ensuring categories exist...');
  
  const targetCategories = await targetApi.getCategories();
  const targetCategoryMap = new Map<string, number>();
  
  // Map existing target categories (skip category groups)
  for (const cat of targetCategories) {
    if (!cat.is_group) {
      targetCategoryMap.set(cat.name.toLowerCase(), cat.id);
    }
  }
  
  // Check if we need to create any categories
  const categoriesToCreate = [
    { name: 'Rent', is_income: false },
    { name: 'Utilities', is_income: false },
    { name: 'Mobile Phone', is_income: false },
    { name: 'Student Loans', is_income: false },
    { name: 'Entertainment', is_income: false },
    { name: 'Restaurants', is_income: false },
    { name: 'Groceries', is_income: false },
    { name: 'Transportation', is_income: false },
    { name: 'Insurance', is_income: false },
    { name: 'Other', is_income: false },
  ];
  
  let incomeCategoryId: number | undefined;
  for (const cat of targetCategories) {
    if (cat.is_income) {
      incomeCategoryId = cat.id;
      break;
    }
  }
  
  // Create missing categories
  for (const catToCreate of categoriesToCreate) {
    const key = catToCreate.name.toLowerCase();
    if (!targetCategoryMap.has(key)) {
      if (DRY_RUN) {
        console.log(`   [DRY RUN] Would create category: ${catToCreate.name}`);
      } else {
        try {
          const newCategory = await targetApi.createCategory({
            name: catToCreate.name,
            is_income: catToCreate.is_income,
            exclude_from_budget: false,
            exclude_from_totals: false,
          });
          
          // Check if response is an error object (some APIs return 200 with error in body)
          if ((newCategory as any)?.error) {
            const errorMsg = (newCategory as any).error;
            if (typeof errorMsg === 'string' && (errorMsg.includes('already exists') || errorMsg.includes('same name'))) {
              // Re-fetch categories to get the latest list
              const updatedTargetCategories = await targetApi.getCategories();
              const existingCat = updatedTargetCategories.find(c => 
                c.name.toLowerCase() === catToCreate.name.toLowerCase() && !c.is_group
              );
              if (existingCat) {
                targetCategoryMap.set(key, existingCat.id);
                console.log(`   ✓ Category exists: ${catToCreate.name} (ID: ${existingCat.id})`);
                await sleep(300);
                continue;
              }
            }
            throw new Error(`API error: ${errorMsg}`);
          }
          
          if (!newCategory || !newCategory.id) {
            console.error(`   ✗ Failed to create category ${catToCreate.name}. Response:`, JSON.stringify(newCategory, null, 2));
            throw new Error(`Failed to create category ${catToCreate.name}`);
          }
          targetCategoryMap.set(key, newCategory.id);
          console.log(`   ✓ Created category: ${catToCreate.name} (ID: ${newCategory.id})`);
          await sleep(300);
        } catch (error: any) {
          // If category already exists, try to find it in the target categories
          const errorMsg = error?.message || error?.toString() || '';
          const errorStr = JSON.stringify(error);
          // Check for various "already exists" error messages in both message and stringified error
          if (errorMsg.includes('already exists') || 
              errorMsg.includes('same name') || 
              errorMsg.includes('A category with the same name') ||
              errorStr.includes('already exists') ||
              errorStr.includes('same name')) {
            // Re-fetch categories to get the latest list
            const updatedTargetCategories = await targetApi.getCategories();
            // Try exact match first (non-group)
            let existingCat = updatedTargetCategories.find(c => 
              c.name.toLowerCase() === catToCreate.name.toLowerCase() && !c.is_group
            );
            // If not found, try case-insensitive partial match
            if (!existingCat) {
              existingCat = updatedTargetCategories.find(c => 
                c.name.toLowerCase().includes(catToCreate.name.toLowerCase()) && !c.is_group
              );
            }
            if (existingCat) {
              targetCategoryMap.set(key, existingCat.id);
              console.log(`   ✓ Category exists: ${catToCreate.name} (ID: ${existingCat.id})`);
            } else {
              // Log available categories for debugging
              const availableCats = updatedTargetCategories
                .filter(c => !c.is_group)
                .map(c => c.name)
                .join(', ');
              console.warn(`   ⚠ Category ${catToCreate.name} already exists but could not be found. Available categories: ${availableCats.substring(0, 200)}...`);
            }
          } else {
            console.warn(`   ⚠ Could not create category ${catToCreate.name}:`, errorMsg);
          }
        }
      }
    } else {
      console.log(`   ✓ Category exists: ${catToCreate.name}`);
    }
  }
  
  // Ensure income category exists
  if (!incomeCategoryId) {
    if (DRY_RUN) {
      console.log('   [DRY RUN] Would create income category');
    } else {
      try {
        const incomeCat = await targetApi.createCategory({
          name: 'Salary',
          is_income: true,
          exclude_from_budget: false,
          exclude_from_totals: false,
        });
        incomeCategoryId = incomeCat.id;
        targetCategoryMap.set('salary', incomeCategoryId);
        console.log(`   ✓ Created income category: Salary (ID: ${incomeCategoryId})`);
      } catch (error) {
        console.warn('   ⚠ Could not create income category:', error);
      }
    }
  } else {
    targetCategoryMap.set('salary', incomeCategoryId);
  }
  
  return targetCategoryMap;
}

function generateHistoricalTransactions(
  monthsBack: number,
  checkingAccountId: number,
  categoryMap: Map<string, number>,
  incomeCategoryId?: number
): Array<{
  date: string;
  amount: string;
  category_id: number | null;
  payee: string;
  asset_id: number;
}> {
  const transactions: Array<{
    date: string;
    amount: string;
    category_id: number | null;
    payee: string;
    asset_id: number;
  }> = [];
  
  const today = new Date();
  
  // Generate transactions for the past N months
  for (let monthOffset = monthsBack; monthOffset >= 0; monthOffset--) {
    const monthDate = new Date(today.getFullYear(), today.getMonth() - monthOffset, 1);
    const year = monthDate.getFullYear();
    const month = monthDate.getMonth();
    
    // Income transaction (1st of month)
    if (incomeCategoryId) {
      transactions.push({
        date: `${year}-${String(month + 1).padStart(2, '0')}-01`,
        amount: `-${MONTHLY_INCOME.toFixed(2)}`, // Negative for income
        category_id: incomeCategoryId,
        payee: 'Employer',
        asset_id: checkingAccountId,
      });
    }
    
    // Rent (1st of month)
    const rentCategoryId = categoryMap.get('rent');
    if (rentCategoryId) {
      transactions.push({
        date: `${year}-${String(month + 1).padStart(2, '0')}-01`,
        amount: RECURRING_EXPENSES.rent.amount.toFixed(2),
        category_id: rentCategoryId,
        payee: RECURRING_EXPENSES.rent.payee,
        asset_id: checkingAccountId,
      });
    }
    
    // Utilities (5th of month)
    const utilitiesCategoryId = categoryMap.get('utilities');
    if (utilitiesCategoryId) {
      transactions.push({
        date: `${year}-${String(month + 1).padStart(2, '0')}-05`,
        amount: RECURRING_EXPENSES.utilities.amount.toFixed(2),
        category_id: utilitiesCategoryId,
        payee: RECURRING_EXPENSES.utilities.payee,
        asset_id: checkingAccountId,
      });
    }
    
    // Student Loans (1st of month)
    const studentLoansCategoryId = categoryMap.get('student loans');
    if (studentLoansCategoryId) {
      transactions.push({
        date: `${year}-${String(month + 1).padStart(2, '0')}-01`,
        amount: RECURRING_EXPENSES.studentLoans.amount.toFixed(2),
        category_id: studentLoansCategoryId,
        payee: RECURRING_EXPENSES.studentLoans.payee,
        asset_id: checkingAccountId,
      });
    }
    
    // Insurance (1st of month)
    const insuranceCategoryId = categoryMap.get('insurance');
    if (insuranceCategoryId) {
      transactions.push({
        date: `${year}-${String(month + 1).padStart(2, '0')}-01`,
        amount: RECURRING_EXPENSES.insurance.amount.toFixed(2),
        category_id: insuranceCategoryId,
        payee: RECURRING_EXPENSES.insurance.payee,
        asset_id: checkingAccountId,
      });
    }
    
    // Mobile Phone (15th of month)
    const mobileCategoryId = categoryMap.get('mobile phone');
    if (mobileCategoryId) {
      transactions.push({
        date: `${year}-${String(month + 1).padStart(2, '0')}-15`,
        amount: RECURRING_EXPENSES.mobilePhone.amount.toFixed(2),
        category_id: mobileCategoryId,
        payee: RECURRING_EXPENSES.mobilePhone.payee,
        asset_id: checkingAccountId,
      });
    }
    
    // Transportation (15th of month)
    const transportationCategoryId = categoryMap.get('transportation');
    if (transportationCategoryId) {
      transactions.push({
        date: `${year}-${String(month + 1).padStart(2, '0')}-15`,
        amount: RECURRING_EXPENSES.transportation.amount.toFixed(2),
        category_id: transportationCategoryId,
        payee: RECURRING_EXPENSES.transportation.payee,
        asset_id: checkingAccountId,
      });
    }
    
    // Entertainment (20th of month)
    const entertainmentCategoryId = categoryMap.get('entertainment');
    if (entertainmentCategoryId) {
      transactions.push({
        date: `${year}-${String(month + 1).padStart(2, '0')}-20`,
        amount: RECURRING_EXPENSES.entertainment.amount.toFixed(2),
        category_id: entertainmentCategoryId,
        payee: RECURRING_EXPENSES.entertainment.payee,
        asset_id: checkingAccountId,
      });
    }
    
    // Restaurants (10th of month)
    const restaurantsCategoryId = categoryMap.get('restaurants');
    if (restaurantsCategoryId) {
      transactions.push({
        date: `${year}-${String(month + 1).padStart(2, '0')}-10`,
        amount: RECURRING_EXPENSES.restaurants.amount.toFixed(2),
        category_id: restaurantsCategoryId,
        payee: RECURRING_EXPENSES.restaurants.payee,
        asset_id: checkingAccountId,
      });
    }
    
    // Groceries (weekly - 4 transactions per month, ~$125/week)
    const groceriesCategoryId = categoryMap.get('groceries');
    if (groceriesCategoryId) {
      const weeklyAmount = 125.00; // $125 per week = $500/month
      // Generate 4-5 transactions per month (depending on month length)
      const daysInMonth = new Date(year, month + 1, 0).getDate();
      const numWeeks = Math.floor(daysInMonth / 7);
      for (let week = 0; week < numWeeks; week++) {
        const day = 1 + (week * 7); // 1st, 8th, 15th, 22nd, etc.
        if (day <= daysInMonth) {
          transactions.push({
            date: `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
            amount: weeklyAmount.toFixed(2),
            category_id: groceriesCategoryId,
            payee: RECURRING_EXPENSES.groceries.payee,
            asset_id: checkingAccountId,
          });
        }
      }
    }
    
    // Other (25th of month)
    const otherCategoryId = categoryMap.get('other');
    if (otherCategoryId) {
      transactions.push({
        date: `${year}-${String(month + 1).padStart(2, '0')}-25`,
        amount: RECURRING_EXPENSES.other.amount.toFixed(2),
        category_id: otherCategoryId,
        payee: RECURRING_EXPENSES.other.payee,
        asset_id: checkingAccountId,
      });
    }
  }
  
  return transactions;
}

async function createTransactions(
  targetApi: LunchMoneyAPI,
  transactions: Array<{
    date: string;
    amount: string;
    category_id: number | null;
    payee: string;
    asset_id: number;
  }>
): Promise<number[]> {
  console.log(`💸 Creating ${transactions.length} historical transactions...`);
  
  if (DRY_RUN) {
    console.log('   [DRY RUN] Would create transactions:');
    transactions.slice(0, 5).forEach(tx => {
      console.log(`     - ${tx.date}: ${tx.payee} $${tx.amount}`);
    });
    console.log(`     ... and ${transactions.length - 5} more`);
    return [];
  }
  
  const transactionIds: number[] = [];
  const BATCH_SIZE = 50; // API may have limits
  
  for (let i = 0; i < transactions.length; i += BATCH_SIZE) {
    const batch = transactions.slice(i, i + BATCH_SIZE);
    
    try {
      const response = await targetApi.createTransactions({
        transactions: batch.map(tx => ({
          date: tx.date,
          amount: tx.amount,
          category_id: tx.category_id,
          payee: tx.payee,
          asset_id: tx.asset_id,
          skip_duplicates: true,
          check_for_recurring: true,
        })),
        skip_duplicates: true,
        check_for_recurring: true,
      });
      
      if (!response) {
        console.error(`   ✗ No response from API for batch ${Math.floor(i / BATCH_SIZE) + 1}`);
        continue;
      }
      
      // Handle both success and error responses
      if (response.error) {
        console.warn(`   ⚠ Batch ${Math.floor(i / BATCH_SIZE) + 1} had errors:`, response.error);
        // Continue to next batch even if some transactions failed
        continue;
      }
      
      if (!response.ids || !Array.isArray(response.ids)) {
        console.error(`   ✗ Unexpected response format from API:`, JSON.stringify(response, null, 2));
        continue; // Skip this batch but continue
      }
      
      transactionIds.push(...response.ids);
      console.log(`   ✓ Created batch ${Math.floor(i / BATCH_SIZE) + 1} (${response.ids.length} transactions)`);
      
      await sleep(1000); // Rate limiting
    } catch (error) {
      console.error(`   ✗ Error creating transaction batch ${Math.floor(i / BATCH_SIZE) + 1}:`, error);
    }
  }
  
  console.log(`   ✓ Created ${transactionIds.length} transactions total`);
  return transactionIds;
}

async function createBudgets(
  targetApi: LunchMoneyAPI,
  categoryMap: Map<string, number>
): Promise<number[]> {
  console.log('💰 Creating budgets...');
  
  const currentDate = new Date();
  const startDate = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}-01`;
  
  const budgetIds: number[] = [];
  
  const budgetsToCreate = [
    { name: 'rent', amount: BUDGET_AMOUNTS.rent },
    { name: 'utilities', amount: BUDGET_AMOUNTS.utilities },
    { name: 'student loans', amount: BUDGET_AMOUNTS.studentLoans },
    { name: 'entertainment', amount: BUDGET_AMOUNTS.entertainment },
    { name: 'restaurants', amount: BUDGET_AMOUNTS.restaurants },
    { name: 'groceries', amount: BUDGET_AMOUNTS.groceries },
    { name: 'transportation', amount: BUDGET_AMOUNTS.transportation },
    { name: 'insurance', amount: BUDGET_AMOUNTS.insurance },
    { name: 'other', amount: BUDGET_AMOUNTS.other },
  ];
  
  for (const budget of budgetsToCreate) {
    const categoryId = categoryMap.get(budget.name);
    if (!categoryId) {
      console.warn(`   ⚠ Category not found for budget: ${budget.name}`);
      continue;
    }
    
    if (DRY_RUN) {
      console.log(`   [DRY RUN] Would create budget: ${budget.name} $${budget.amount} (category ID: ${categoryId})`);
    } else {
      try {
        await targetApi.updateBudget({
          start_date: startDate,
          category_id: categoryId,
          amount: budget.amount,
          currency: 'USD',
        });
        budgetIds.push(categoryId);
        console.log(`   ✓ Created budget: ${budget.name} $${budget.amount}`);
        await sleep(300);
      } catch (error) {
        console.error(`   ✗ Error creating budget for ${budget.name}:`, error);
      }
    }
  }
  
  return budgetIds;
}

async function main() {
  console.log('🚀 Starting Demo Account Builder');
  console.log(`   Source API Key: ${SOURCE_API_KEY.substring(0, 10)}...`);
  console.log(`   Target API Key: ${TARGET_API_KEY.substring(0, 10)}...`);
  if (DRY_RUN) {
    console.log('   ⚠ DRY RUN MODE - No changes will be made');
  }
  console.log('');
  
  const sourceApi = new LunchMoneyAPI(SOURCE_API_KEY);
  const targetApi = new LunchMoneyAPIWrite(TARGET_API_KEY);
  
  try {
    // Step 1: Fetch source account data
    const { categories: sourceCategories, categoryMap: sourceCategoryMap, incomeCategoryId: sourceIncomeCategoryId } = 
      await fetchSourceAccountData(sourceApi);
    
    // Step 2: Create accounts
    const { checkingAccountId, savingsAccountId } = await createAccounts(targetApi);
    
    if (!checkingAccountId) {
      throw new Error('Failed to create checking account');
    }
    
    // Step 3: Ensure categories exist in target account
    const targetCategoryMap = await ensureCategories(targetApi, sourceCategories, sourceCategoryMap);
    
    // Find income category in target
    let targetIncomeCategoryId: number | undefined;
    for (const [name, id] of targetCategoryMap.entries()) {
      const cat = await targetApi.getCategories().then(cats => cats.find(c => c.id === id));
      if (cat?.is_income) {
        targetIncomeCategoryId = id;
        break;
      }
    }
    
    // Step 4: Generate and create historical transactions (past 9 months)
    const historicalTransactions = generateHistoricalTransactions(
      9, // 9 months back
      checkingAccountId,
      targetCategoryMap,
      targetIncomeCategoryId
    );
    
    const transactionIds = await createTransactions(targetApi, historicalTransactions);
    
    // Step 5: Create budgets
    const budgetIds = await createBudgets(targetApi, targetCategoryMap);
    
    console.log('');
    console.log('✅ Demo account setup complete!');
    console.log(`   Accounts created: ${checkingAccountId ? 1 : 0} checking, ${savingsAccountId ? 1 : 0} savings`);
    console.log(`   Transactions created: ${transactionIds.length}`);
    console.log(`   Budgets created: ${budgetIds.length}`);
    console.log('');
    console.log('📝 Note: Recurring items will be automatically detected by LunchMoney');
    console.log('   from the historical transaction patterns. You may need to review');
    console.log('   and convert them in the UI.');
    
  } catch (error) {
    console.error('');
    console.error('❌ Error building demo account:', error);
    process.exit(1);
  }
}

main().catch(error => {
  console.error('Fatal error:', error);
  process.exit(1);
});
