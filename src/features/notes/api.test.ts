// jest.mock factories are hoisted above `const` declarations — build the mock
// fully INSIDE the factory (never reference an outer const from it), then get
// the same instance back by importing the (now-mocked) module afterward.
jest.mock('../../lib/supabase', () => {
  const { createSupabaseMock } = require('../../../.claude/skills/gen-test/templates/supabase-mock');
  return { supabase: createSupabaseMock({ data: [], error: null }) };
});

import { supabase } from '../../lib/supabase';
import { listNotes, createNote } from './api';

const mockClient = supabase as any;

describe('notes api', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  it('listNotes returns the data from the query builder', async () => {
    const result = await listNotes();
    expect(result).toEqual([]);
    expect(mockClient.from).toHaveBeenCalledWith('notes');
  });

  it('listNotes throws when the query builder returns an error', async () => {
    jest.resetModules();
    jest.doMock('../../lib/supabase', () => {
      const { createSupabaseMock } = require('../../../.claude/skills/gen-test/templates/supabase-mock');
      return { supabase: createSupabaseMock({ data: null, error: new Error('boom') }) };
    });
    const { listNotes: listNotesWithError } = require('./api');
    await expect(listNotesWithError()).rejects.toThrow('boom');
  });

  it('createNote inserts with the current user id attached', async () => {
    const created = { id: '1', title: 't', content: 'c' };
    jest.resetModules();
    jest.doMock('../../lib/supabase', () => {
      const { createSupabaseMock } = require('../../../.claude/skills/gen-test/templates/supabase-mock');
      return { supabase: createSupabaseMock({ data: created, error: null }) };
    });
    const { createNote: createNoteWithUser } = require('./api');
    const { supabase: scopedClient } = require('../../lib/supabase');
    const result = await createNoteWithUser({ title: 't', content: 'c' });
    expect(result).toEqual(created);
    expect(scopedClient.insert).toHaveBeenCalledWith(
      expect.objectContaining({ title: 't', content: 'c', user_id: 'test-user-id' }),
    );
  });
});
