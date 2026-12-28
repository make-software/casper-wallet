import type { ITxSignatureRequestAuctionAction } from 'casper-wallet-core';

import { getAuctionEntryPointName, getAuctionParties } from './auction-parties';

const A = `01${'aa'.repeat(32)}`;
const B = `01${'bb'.repeat(32)}`;

const parties = (entryPoint: string) =>
  getAuctionParties({
    entryPoint,
    fromValidator: A,
    fromValidatorKeyType: 'publicKey',
    fromValidatorAccountInfo: null,
    toValidator: B,
    toValidatorKeyType: 'publicKey',
    toValidatorAccountInfo: null
  } as ITxSignatureRequestAuctionAction);

const toOnly = (entryPoint: string) =>
  getAuctionParties({
    entryPoint,
    fromValidator: null,
    toValidator: A,
    toValidatorKeyType: 'publicKey',
    toValidatorAccountInfo: null
  } as ITxSignatureRequestAuctionAction);

const party = (label: string, key: string) => ({
  label,
  key,
  keyType: 'publicKey',
  accountInfo: null
});

describe('getAuctionEntryPointName', () => {
  it.each([
    ['AddBid', 'add_bid'],
    ['WithdrawBid', 'withdraw_bid'],
    ['ActivateBid', 'activate_bid'],
    ['ChangeBidPublicKey', 'change_bid_public_key'],
    ['AddReservations', 'add_reservations'],
    ['CancelReservations', 'cancel_reservations'],
    ['Delegate', 'delegate']
  ])('reads the native name %s as %s', (native, name) => {
    expect(getAuctionEntryPointName(native)).toBe(name);
  });

  it.each(['add_bid', 'change_bid_public_key'])(
    'keeps the contract call name %s',
    name => {
      expect(getAuctionEntryPointName(name)).toBe(name);
    }
  );
});

describe('getAuctionParties', () => {
  it.each(['change_bid_public_key', 'ChangeBidPublicKey'])(
    'names the current and new key of %s',
    entryPoint => {
      expect(parties(entryPoint)).toEqual([
        party('Current key', A),
        party('New key', B)
      ]);
    }
  );

  it.each(['add_bid', 'withdraw_bid', 'AddBid', 'WithdrawBid'])(
    'names the bidder of %s',
    entryPoint => {
      expect(toOnly(entryPoint)).toEqual([party('Bidder', A)]);
    }
  );

  it.each(['activate_bid', 'ActivateBid'])(
    'names the validator of %s',
    entryPoint => {
      expect(toOnly(entryPoint)).toEqual([party('Validator', A)]);
    }
  );

  it.each([
    'delegate',
    'undelegate',
    'redelegate',
    'add_reservations',
    'cancel_reservations'
  ])('has no parties for %s', entryPoint => {
    expect(parties(entryPoint)).toEqual([]);
  });
});
