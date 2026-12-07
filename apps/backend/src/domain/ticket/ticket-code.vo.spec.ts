import { describe, expect, test } from 'vitest';
import { InvalidTicketCodeError } from './errors.js';
import { TicketCode } from './ticket-code.vo.js';

describe('TicketCode', () => {
  test('creates, generates and compares a valid code', () => {
    const generated = TicketCode.generate();
    const restored = TicketCode.create('K8P4N2Q7RT');

    expect(generated.value).toMatch(/^[A-Z0-9]{10}$/);
    expect(restored.equals(TicketCode.create('K8P4N2Q7RT'))).toBe(true);
  });

  test.each(['SHORT', 'K8P4N2Q7R!', 'k8p4n2q7rt'])(
    'rejects invalid code %j',
    (value) => {
      expect(() => TicketCode.create(value)).toThrow(InvalidTicketCodeError);
    },
  );
});
