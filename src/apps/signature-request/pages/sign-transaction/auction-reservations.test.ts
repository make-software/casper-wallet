import type { IAuctionReservation } from 'casper-wallet-core';

import { getReservationRow } from './auction-reservations';

const K = `01${'aa'.repeat(32)}`;
const V = `01${'bb'.repeat(32)}`;
const PURSE = 'cc'.repeat(32);

const reservation = (
  overrides: Partial<IAuctionReservation> = {}
): IAuctionReservation => ({
  delegatorKind: 'publicKey',
  delegator: K,
  delegatorAccountInfo: null,
  validator: V,
  validatorAccountInfo: null,
  delegationRate: 10,
  ...overrides
});

describe('getReservationRow', () => {
  it('reads an added reservation by public key', () => {
    expect(getReservationRow(reservation())).toEqual({
      delegator: { key: K, isPurse: false, accountInfo: null },
      validator: V,
      validatorAccountInfo: null,
      rate: '10%'
    });
  });

  it('marks a purse delegator', () => {
    expect(
      getReservationRow(
        reservation({ delegatorKind: 'purse', delegator: PURSE })
      ).delegator
    ).toEqual({ key: PURSE, isPurse: true, accountInfo: null });
  });

  it('has no rate for a cancelled reservation', () => {
    expect(
      getReservationRow(reservation({ delegationRate: null })).rate
    ).toBeNull();
  });
});
