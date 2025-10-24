/**
 * @fileoverview Unit tests for parameter validation utilities.
 *
 * Tests all validation functions including required fields, enums,
 * integers, strings, and Zod schema validation.
 */

import { z } from 'zod';
import {
  validateRequired,
  validateEnum,
  validatePositiveInteger,
  validateNonNegativeInteger,
  validateNonEmptyString,
  validateCommitHash,
  validateWithSchema,
  validateWithSchemaOrThrow,
  extractAndValidateParams,
  conditionalValidateRequired,
  createValidator,
} from '../parameter-validator.js';

describe('parameter-validator', () => {
  describe('validateRequired', () => {
    it('should pass with all required fields present', () => {
      const args = { workspaceSlug: 'workspace', repoSlug: 'repo' };
      expect(() => {
        validateRequired(args, ['workspaceSlug', 'repoSlug'], 'test_operation');
      }).not.toThrow();
    });

    it('should throw with missing field', () => {
      const args = { workspaceSlug: 'workspace' };
      expect(() => {
        validateRequired(args, ['workspaceSlug', 'repoSlug'], 'test_operation');
      }).toThrow('Missing required parameter(s) for test_operation: repoSlug');
    });

    it('should handle null values', () => {
      const args = { workspaceSlug: 'workspace', repoSlug: null };
      expect(() => {
        validateRequired(args, ['workspaceSlug', 'repoSlug'], 'test_operation');
      }).toThrow('Missing required parameter(s) for test_operation: repoSlug');
    });

    it('should handle undefined values', () => {
      const args = { workspaceSlug: 'workspace', repoSlug: undefined };
      expect(() => {
        validateRequired(args, ['workspaceSlug', 'repoSlug'], 'test_operation');
      }).toThrow('Missing required parameter(s) for test_operation: repoSlug');
    });

    it('should list all missing fields', () => {
      const args = {};
      expect(() => {
        validateRequired(args, ['field1', 'field2', 'field3'], 'test_operation');
      }).toThrow('Missing required parameter(s) for test_operation: field1, field2, field3');
    });

    it('should allow falsy but defined values', () => {
      const args = { value: 0, flag: false, text: '' };
      expect(() => {
        validateRequired(args, ['value', 'flag', 'text'], 'test_operation');
      }).not.toThrow();
    });
  });

  describe('validateEnum', () => {
    it('should pass with valid enum value', () => {
      expect(() => {
        validateEnum('list', ['list', 'get', 'create'] as const, 'action');
      }).not.toThrow();
    });

    it('should throw with invalid enum value', () => {
      expect(() => {
        validateEnum('invalid', ['list', 'get', 'create'] as const, 'action');
      }).toThrow('Invalid value for action: invalid. Must be one of: list, get, create');
    });

    it('should include parameter name in error', () => {
      expect(() => {
        validateEnum('bad', ['a', 'b'] as const, 'status');
      }).toThrow('Invalid value for status:');
    });

    it('should list all valid values', () => {
      expect(() => {
        validateEnum('x', ['OPEN', 'CLOSED', 'PENDING'] as const, 'state');
      }).toThrow('Must be one of: OPEN, CLOSED, PENDING');
    });
  });

  describe('validatePositiveInteger', () => {
    it('should pass with positive integer', () => {
      expect(() => {
        validatePositiveInteger(42, 'issueId');
      }).not.toThrow();
    });

    it('should throw with zero', () => {
      expect(() => {
        validatePositiveInteger(0, 'issueId');
      }).toThrow('issueId must be a positive integer');
    });

    it('should throw with negative number', () => {
      expect(() => {
        validatePositiveInteger(-5, 'issueId');
      }).toThrow('issueId must be a positive integer');
    });

    it('should throw with non-integer', () => {
      expect(() => {
        validatePositiveInteger(3.14, 'issueId');
      }).toThrow('issueId must be a positive integer');
    });

    it('should throw with non-number', () => {
      expect(() => {
        validatePositiveInteger('42', 'issueId');
      }).toThrow('issueId must be a positive integer');
    });
  });

  describe('validateNonNegativeInteger', () => {
    it('should pass with zero', () => {
      expect(() => {
        validateNonNegativeInteger(0, 'limit');
      }).not.toThrow();
    });

    it('should pass with positive integer', () => {
      expect(() => {
        validateNonNegativeInteger(42, 'limit');
      }).not.toThrow();
    });

    it('should throw with negative', () => {
      expect(() => {
        validateNonNegativeInteger(-1, 'limit');
      }).toThrow('limit must be a non-negative integer');
    });

    it('should throw with non-integer', () => {
      expect(() => {
        validateNonNegativeInteger(3.5, 'limit');
      }).toThrow('limit must be a non-negative integer');
    });
  });

  describe('validateNonEmptyString', () => {
    it('should pass with non-empty string', () => {
      expect(() => {
        validateNonEmptyString('test', 'title');
      }).not.toThrow();
    });

    it('should throw with empty string', () => {
      expect(() => {
        validateNonEmptyString('', 'title');
      }).toThrow('title must be a non-empty string');
    });

    it('should throw with non-string', () => {
      expect(() => {
        validateNonEmptyString(123, 'title');
      }).toThrow('title must be a non-empty string');
    });

    it('should throw with null', () => {
      expect(() => {
        validateNonEmptyString(null, 'title');
      }).toThrow('title must be a non-empty string');
    });
  });

  describe('validateCommitHash', () => {
    it('should pass with valid 40-char hex hash', () => {
      const validHash = 'a'.repeat(40);
      expect(() => {
        validateCommitHash(validHash, 'commitHash');
      }).not.toThrow();
    });

    it('should throw with wrong length', () => {
      expect(() => {
        validateCommitHash('abc123', 'commitHash');
      }).toThrow('commitHash must be a valid commit hash');
    });

    it('should throw with non-hex characters', () => {
      expect(() => {
        validateCommitHash('g'.repeat(40), 'commitHash');
      }).toThrow('commitHash must be a valid commit hash');
    });

    it('should throw with non-string', () => {
      expect(() => {
        validateCommitHash(12345, 'commitHash');
      }).toThrow('commitHash must be a valid commit hash');
    });
  });

  describe('validateWithSchema', () => {
    const schema = z.object({
      name: z.string(),
      age: z.number().positive(),
    });

    it('should return success with valid data', () => {
      const result = validateWithSchema(schema, { name: 'John', age: 30 });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toEqual({ name: 'John', age: 30 });
      }
    });

    it('should return error with invalid data', () => {
      const result = validateWithSchema(schema, { name: 'John', age: -5 });

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error).toBeDefined();
      }
    });

    it('should return error with missing fields', () => {
      const result = validateWithSchema(schema, { name: 'John' });

      expect(result.success).toBe(false);
    });
  });

  describe('validateWithSchemaOrThrow', () => {
    const schema = z.object({
      name: z.string(),
      age: z.number().positive(),
    });

    it('should return data with valid input', () => {
      const result = validateWithSchemaOrThrow(schema, { name: 'John', age: 30 });

      expect(result).toEqual({ name: 'John', age: 30 });
    });

    it('should throw with invalid input', () => {
      expect(() => {
        validateWithSchemaOrThrow(schema, { name: 'John', age: -5 });
      }).toThrow('Validation failed');
    });

    it('should include context in error message', () => {
      expect(() => {
        validateWithSchemaOrThrow(schema, { age: -5 }, 'create_issue');
      }).toThrow('Validation failed (create_issue)');
    });
  });

  describe('extractAndValidateParams', () => {
    const schema = z.object({
      workspaceSlug: z.string(),
      repoSlug: z.string(),
    });

    it('should extract and validate parameters', () => {
      const args = { workspaceSlug: 'workspace', repoSlug: 'repo', extra: 'field' };
      const result = extractAndValidateParams(args, schema);

      expect(result).toEqual({ workspaceSlug: 'workspace', repoSlug: 'repo' });
    });

    it('should throw with invalid data', () => {
      const args = { workspaceSlug: 'workspace' };
      expect(() => {
        extractAndValidateParams(args, schema);
      }).toThrow();
    });
  });

  describe('conditionalValidateRequired', () => {
    it('should validate when condition is true', () => {
      const args = { field1: 'value' };
      expect(() => {
        conditionalValidateRequired(true, args, ['field1', 'field2'], 'operation');
      }).toThrow('Missing required parameter(s)');
    });

    it('should not validate when condition is false', () => {
      const args = { field1: 'value' };
      expect(() => {
        conditionalValidateRequired(false, args, ['field1', 'field2'], 'operation');
      }).not.toThrow();
    });
  });

  describe('createValidator', () => {
    it('should create a validator function', () => {
      const validator = createValidator(['field1', 'field2'], 'test_operation');

      expect(typeof validator).toBe('function');
    });

    it('should created validator should validate required fields', () => {
      const validator = createValidator(['field1', 'field2'], 'test_operation');
      const args = { field1: 'value' };

      expect(() => {
        validator(args);
      }).toThrow('Missing required parameter(s) for test_operation: field2');
    });

    it('should created validator should pass with valid args', () => {
      const validator = createValidator(['field1', 'field2'], 'test_operation');
      const args = { field1: 'value1', field2: 'value2' };

      expect(() => {
        validator(args);
      }).not.toThrow();
    });

    it('should be reusable', () => {
      const validator = createValidator(['id', 'name'], 'operation');

      // First use
      expect(() => {
        validator({ id: 1 });
      }).toThrow();

      // Second use with same validator
      expect(() => {
        validator({ id: 1, name: 'test' });
      }).not.toThrow();
    });
  });
});
