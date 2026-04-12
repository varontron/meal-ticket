import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { getCategoryType } from '../../../../src/shared/utils/categoryMapper';
import type { Category } from '../../../../src/shared/types/category';

describe('categoryMapper', () => {
  const CATEGORY_SETTINGS_STORAGE_KEY = 'category_settings';

  beforeEach(() => {
    // Clear localStorage before each test
    localStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
  });

  describe('getCategoryType', () => {
    it('should return default "Discretionary" when no settings exist', () => {
      const category: Category = {
        id: 1,
        name: 'Food',
        description: null,
        is_income: false,
        exclude_from_budget: false,
        exclude_from_totals: false,
        archived: false,
        archived_on: null,
        updated_at: null,
        created_at: null,
        is_group: false,
        group_id: null,
        order: null,
      };

      const type = getCategoryType(category);
      expect(type).toBe('Discretionary');
    });

    it('should return stored type from localStorage', () => {
      const category: Category = {
        id: 1,
        name: 'Food',
        description: null,
        is_income: false,
        exclude_from_budget: false,
        exclude_from_totals: false,
        archived: false,
        archived_on: null,
        updated_at: null,
        created_at: null,
        is_group: false,
        group_id: null,
        order: null,
      };

      const settings = { 1: 'Income' };
      localStorage.setItem(CATEGORY_SETTINGS_STORAGE_KEY, JSON.stringify(settings));

      const type = getCategoryType(category);
      expect(type).toBe('Income');
    });

    it('should return null if explicitly set to null (Ignore)', () => {
      const category: Category = {
        id: 2,
        name: 'Ignored Category',
        description: null,
        is_income: false,
        exclude_from_budget: false,
        exclude_from_totals: false,
        archived: false,
        archived_on: null,
        updated_at: null,
        created_at: null,
        is_group: false,
        group_id: null,
        order: null,
      };

      const settings = { 2: null };
      localStorage.setItem(CATEGORY_SETTINGS_STORAGE_KEY, JSON.stringify(settings));

      const type = getCategoryType(category);
      expect(type).toBeNull();
    });

    it('should handle multiple categories with different types', () => {
      const category1: Category = {
        id: 1,
        name: 'Salary',
        description: null,
        is_income: true,
        exclude_from_budget: false,
        exclude_from_totals: false,
        archived: false,
        archived_on: null,
        updated_at: null,
        created_at: null,
        is_group: false,
        group_id: null,
        order: null,
      };

      const category2: Category = {
        id: 2,
        name: 'Rent',
        description: null,
        is_income: false,
        exclude_from_budget: false,
        exclude_from_totals: false,
        archived: false,
        archived_on: null,
        updated_at: null,
        created_at: null,
        is_group: false,
        group_id: null,
        order: null,
      };

      const settings = {
        1: 'Income',
        2: 'Non-Discretionary',
      };
      localStorage.setItem(CATEGORY_SETTINGS_STORAGE_KEY, JSON.stringify(settings));

      expect(getCategoryType(category1)).toBe('Income');
      expect(getCategoryType(category2)).toBe('Non-Discretionary');
    });

    it('should return default for category not in settings', () => {
      const category1: Category = {
        id: 1,
        name: 'Food',
        description: null,
        is_income: false,
        exclude_from_budget: false,
        exclude_from_totals: false,
        archived: false,
        archived_on: null,
        updated_at: null,
        created_at: null,
        is_group: false,
        group_id: null,
        order: null,
      };

      const category2: Category = {
        id: 2,
        name: 'Entertainment',
        description: null,
        is_income: false,
        exclude_from_budget: false,
        exclude_from_totals: false,
        archived: false,
        archived_on: null,
        updated_at: null,
        created_at: null,
        is_group: false,
        group_id: null,
        order: null,
      };

      const settings = { 1: 'Debt' };
      localStorage.setItem(CATEGORY_SETTINGS_STORAGE_KEY, JSON.stringify(settings));

      expect(getCategoryType(category1)).toBe('Debt');
      expect(getCategoryType(category2)).toBe('Discretionary'); // Default
    });
  });
});
