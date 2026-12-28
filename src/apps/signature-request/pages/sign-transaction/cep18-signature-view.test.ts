import type { ITxSignatureRequestCep18Action } from 'casper-wallet-core';

import { getCep18SignatureRows } from './cep18-signature-view';

const A = 'aa'.repeat(32);
const B = 'bb'.repeat(32);
const C = 'cc'.repeat(32);

const action = (
  overrides: Partial<ITxSignatureRequestCep18Action>
): ITxSignatureRequestCep18Action => ({
  type: 'CEP18',
  entryPoint: 'transfer',
  recipientKey: A,
  recipientKeyType: 'accountHash',
  recipientAccountInfo: null,
  ownerKey: null,
  ownerKeyType: null,
  ownerAccountInfo: null,
  decimals: 9,
  symbol: 'TKN',
  isAmountUnknown: false,
  amount: '5000000000',
  decimalAmount: '5',
  formattedDecimalAmount: '5',
  fiatAmount: '',
  contractName: 'Token',
  contractPackageHash: 'ff'.repeat(32),
  contractHash: null,
  contractLink: null,
  iconUrl: null,
  args: {},
  ...overrides
});

const AMOUNT = { value: '5', symbol: 'TKN', fiat: '' };

const party = (
  label: string,
  key: string,
  keyType: string | null = 'accountHash'
) => ({
  label,
  key,
  keyType,
  accountInfo: null
});

describe('getCep18SignatureRows', () => {
  it('names the recipient of a transfer', () => {
    expect(getCep18SignatureRows(action({}))).toEqual({
      amountLabel: 'of',
      amount: AMOUNT,
      counterparty: party('to', A),
      owner: null,
      hasOtherArgs: false
    });
  });

  it('names the recipient and the owner of a transfer_from', () => {
    const rows = getCep18SignatureRows(
      action({ entryPoint: 'transfer_from', ownerKey: B })
    );

    expect(rows.counterparty).toEqual(party('to', A));
    expect(rows.owner).toEqual(party('from', B, null));
  });

  it('names the spender of an approval', () => {
    const rows = getCep18SignatureRows(
      action({ entryPoint: 'approve', recipientKey: C })
    );

    expect(rows.amountLabel).toBe('for');
    expect(rows.counterparty).toEqual(party('spender', C));
  });

  it.each(['increase_allowance', 'decrease_allowance'])(
    'names the spender of %s',
    entryPoint => {
      const rows = getCep18SignatureRows(
        action({ entryPoint, recipientKey: C })
      );

      expect(rows.amountLabel).toBe('by');
      expect(rows.counterparty).toEqual(party('spender', C));
    }
  );

  it('names the recipient of a mint', () => {
    const rows = getCep18SignatureRows(
      action({ entryPoint: 'mint', recipientKey: B })
    );

    expect(rows.amountLabel).toBe('of');
    expect(rows.counterparty).toEqual(party('to', B));
  });

  it('shows the owner of a burn once', () => {
    const rows = getCep18SignatureRows(
      action({ entryPoint: 'burn', recipientKey: B, ownerKey: B })
    );

    expect(rows.amountLabel).toBe('of');
    expect(rows.counterparty).toBeNull();
    expect(rows.owner).toEqual(party('owned by', B, null));
  });

  it.each([
    'transfer',
    'transfer_from',
    'approve',
    'increase_allowance',
    'decrease_allowance',
    'mint',
    'burn'
  ])('has no amount for %s when it is unknown', entryPoint => {
    const rows = getCep18SignatureRows(
      action({
        entryPoint,
        isAmountUnknown: true,
        amount: 'N/A',
        decimalAmount: 'N/A',
        formattedDecimalAmount: 'N/A'
      })
    );

    expect(rows.amount).toBeNull();
  });

  it('carries the key types of the recipient and the owner', () => {
    const rows = getCep18SignatureRows(
      action({
        entryPoint: 'transfer_from',
        recipientKeyType: 'contractHash',
        ownerKey: B,
        ownerKeyType: 'publicKey'
      })
    );

    expect(rows.counterparty).toEqual(party('to', A, 'contractHash'));
    expect(rows.owner).toEqual(party('from', B, 'publicKey'));
  });

  it('reports other arguments', () => {
    const rows = getCep18SignatureRows(
      action({ args: { memo: { type: 'string', value: 'hello' } } })
    );

    expect(rows.hasOtherArgs).toBe(true);
  });

  it.each(['init', 'set_metadata'])(
    'shows a known amount of %s, which core removes from its arguments',
    entryPoint => {
      const rows = getCep18SignatureRows(
        action({ entryPoint, recipientKey: '' })
      );

      expect(rows.amountLabel).toBe('of');
      expect(rows.amount).toEqual(AMOUNT);
    }
  );

  it('has neither amount nor counterparty for another entry point without an amount', () => {
    const rows = getCep18SignatureRows(
      action({
        entryPoint: 'init',
        recipientKey: '',
        isAmountUnknown: true,
        amount: 'N/A',
        decimalAmount: 'N/A',
        formattedDecimalAmount: 'N/A'
      })
    );

    expect(rows.amount).toBeNull();
    expect(rows.counterparty).toBeNull();
    expect(rows.owner).toBeNull();
  });

  it('reads the entry point regardless of case, as core does', () => {
    expect(
      getCep18SignatureRows(action({ entryPoint: 'Approve' })).counterparty
    ).toEqual(party('spender', A));
  });

  it('has no counterparty when core could not read the recipient', () => {
    expect(
      getCep18SignatureRows(action({ recipientKey: '' })).counterparty
    ).toBeNull();
  });
});
