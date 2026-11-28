// Minimal chainable mock for the Supabase query builder used throughout
// src/features/*/api.ts (via src/lib/supabase.ts). The real client's query
// builder is thenable (awaitable without calling .single()), so this mock
// implements .then() as well as the chain methods.
//
// Usage in a test file:
//   jest.mock('../../lib/supabase', () => ({ supabase: createSupabaseMock(mockResult) }));
//   (import this file's createSupabaseMock, or inline it — see gen-test's SKILL.md)

export function createSupabaseMock(result: { data: any; error: any }) {
  const builder: any = {};
  const chainMethods = ['from', 'select', 'order', 'eq', 'insert', 'update', 'delete'];
  for (const m of chainMethods) {
    builder[m] = jest.fn(() => builder);
  }
  builder.single = jest.fn(() => Promise.resolve(result));
  builder.then = (resolve: any, reject: any) => Promise.resolve(result).then(resolve, reject);
  builder.auth = {
    getUser: jest.fn(() => Promise.resolve({ data: { user: { id: 'test-user-id' } }, error: null })),
  };
  return builder;
}
