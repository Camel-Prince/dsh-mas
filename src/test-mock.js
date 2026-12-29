import { LlmAdapter } from '@deepseek-ai/dsh-llm'

// Deliberately test-only: the integration harness mounts this keyless adapter
// instead of a paid model. It is not referenced by the shipped MAS presets.
export const name = 'dsh-mas-test-mock-llm'
export const inject = ['llm']

class MockAdapter extends LlmAdapter {
  providerInfo(provider) {
    return { id: provider, name: 'MAS test mock' }
  }

  listModels(provider) {
    return Promise.resolve([{
      provider,
      id: 'mock',
      name: 'MAS test mock',
      inputModalities: ['text'],
    }])
  }

  async *stream(options) {
    options.signal?.throwIfAborted()
    const text = 'MAS_TEST_MOCK_OK'
    yield { type: 'block-start', index: 0, blockType: 'text' }
    yield { type: 'text-delta', index: 0, text }
    yield { type: 'block-end', index: 0, block: { type: 'text', text } }
    yield { type: 'finish', reason: { kind: 'stop' } }
  }
}

export function apply(ctx) {
  ctx.llm.registerAdapter(['mas-test-mock'], new MockAdapter())
}
