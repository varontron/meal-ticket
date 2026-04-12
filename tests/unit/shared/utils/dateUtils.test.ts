import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  getWeekStartDate,
  getWeekEndDate,
  generateWeekPeriods,
  isDateInWeek,
  parseDate,
  formatDate,
} from '../../../../src/shared/utils/dateUtils';

describe('dateUtils', () => {
  describe('getWeekStartDate', () => {
    it('should return Sunday for a date in the middle of the week', () => {
      const wednesday = new Date('2024-01-03'); // Wednesday
      const weekStart = getWeekStartDate(wednesday);
      expect(weekStart.getDay()).toBe(0); // Sunday
      expect(weekStart.toISOString().split('T')[0]).toBe('2023-12-31');
    });

    it('should return the same date if it is already Sunday', () => {
      // Use local date to avoid timezone issues
      const sunday = new Date(2024, 0, 7); // January 7, 2024 (Sunday)
      const weekStart = getWeekStartDate(sunday);
      expect(weekStart.getDay()).toBe(0);
      // Check using formatDate to avoid timezone conversion issues
      expect(formatDate(weekStart)).toBe('2024-01-07');
    });
  });

  describe('getWeekEndDate', () => {
    it('should return Saturday (6 days after Sunday)', () => {
      const sunday = new Date(2024, 0, 7); // January 7, 2024 (Sunday)
      const weekEnd = getWeekEndDate(sunday);
      expect(weekEnd.getDay()).toBe(6); // Saturday
      expect(formatDate(weekEnd)).toBe('2024-01-13');
    });

    it('should handle month boundaries correctly', () => {
      const sunday = new Date(2024, 0, 28); // January 28, 2024 (Sunday)
      const weekEnd = getWeekEndDate(sunday);
      expect(weekEnd.getDay()).toBe(6);
      expect(formatDate(weekEnd)).toBe('2024-02-03');
    });
  });

  describe('generateWeekPeriods', () => {
    it('should generate correct number of weeks', () => {
      const startDate = new Date('2024-01-01');
      const weeks = generateWeekPeriods(startDate, 4);
      expect(weeks.length).toBe(4);
    });

    it('should generate weeks starting from Sunday of the start date week', () => {
      const startDate = new Date('2024-01-03'); // Wednesday
      const weeks = generateWeekPeriods(startDate, 1);
      expect(weeks[0].start.getDay()).toBe(0); // Sunday
      expect(weeks[0].date).toBe('2023-12-31');
    });

    it('should generate consecutive weeks', () => {
      const startDate = new Date(2024, 0, 7); // January 7, 2024 (Sunday)
      const weeks = generateWeekPeriods(startDate, 3);
      
      expect(weeks[0].date).toBe('2024-01-07');
      expect(weeks[1].date).toBe('2024-01-14');
      expect(weeks[2].date).toBe('2024-01-21');
    });

    it('should include correct start and end dates for each week', () => {
      const startDate = new Date('2024-01-07'); // Sunday
      const weeks = generateWeekPeriods(startDate, 1);
      
      expect(weeks[0].start.getDay()).toBe(0); // Sunday
      expect(weeks[0].end.getDay()).toBe(6); // Saturday
      expect(weeks[0].end.getTime() - weeks[0].start.getTime()).toBe(6 * 24 * 60 * 60 * 1000);
    });
  });

  describe('isDateInWeek', () => {
    it('should return true for date within the week', () => {
      const weekStart = new Date('2024-01-07'); // Sunday
      const dateInWeek = new Date('2024-01-10'); // Wednesday
      expect(isDateInWeek(dateInWeek, weekStart)).toBe(true);
    });

    it('should return true for date on week start (Sunday)', () => {
      const weekStart = new Date('2024-01-07');
      expect(isDateInWeek(weekStart, weekStart)).toBe(true);
    });

    it('should return true for date on week end (Saturday)', () => {
      const weekStart = new Date('2024-01-07');
      const weekEnd = getWeekEndDate(weekStart);
      expect(isDateInWeek(weekEnd, weekStart)).toBe(true);
    });

    it('should return false for date before the week', () => {
      const weekStart = new Date('2024-01-07');
      const dateBefore = new Date('2024-01-06'); // Saturday of previous week
      expect(isDateInWeek(dateBefore, weekStart)).toBe(false);
    });

    it('should return false for date after the week', () => {
      const weekStart = new Date('2024-01-07');
      const dateAfter = new Date('2024-01-14'); // Sunday of next week
      expect(isDateInWeek(dateAfter, weekStart)).toBe(false);
    });
  });

  describe('parseDate', () => {
    it('should parse ISO date string to Date object', () => {
      const dateString = '2024-01-15';
      const date = parseDate(dateString);
      expect(date).toBeInstanceOf(Date);
      expect(date.toISOString().split('T')[0]).toBe('2024-01-15');
    });

    it('should handle ISO datetime strings', () => {
      const dateString = '2024-01-15T10:30:00Z';
      const date = parseDate(dateString);
      expect(date).toBeInstanceOf(Date);
    });
  });

  describe('formatDate', () => {
    it('should format Date object to YYYY-MM-DD string', () => {
      const date = new Date(2024, 0, 15); // January 15, 2024
      const formatted = formatDate(date);
      expect(formatted).toBe('2024-01-15');
    });

    it('should handle dates with time components', () => {
      const date = new Date('2024-01-15T10:30:00Z');
      const formatted = formatDate(date);
      expect(formatted).toBe('2024-01-15');
    });
  });
});
