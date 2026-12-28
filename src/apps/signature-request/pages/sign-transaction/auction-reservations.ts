import type { IAccountInfo, IAuctionReservation } from 'casper-wallet-core';
import type { Maybe } from 'casper-wallet-core/src/typings/common';

export interface IReservationRow {
  delegator: {
    key: string;
    isPurse: boolean;
    accountInfo: Maybe<IAccountInfo>;
  };
  validator: string;
  validatorAccountInfo: Maybe<IAccountInfo>;
  rate: string | null;
}

export const getReservationRow = (
  reservation: IAuctionReservation
): IReservationRow => ({
  delegator: {
    key: reservation.delegator,
    isPurse: reservation.delegatorKind === 'purse',
    accountInfo: reservation.delegatorAccountInfo
  },
  validator: reservation.validator,
  validatorAccountInfo: reservation.validatorAccountInfo,
  rate:
    reservation.delegationRate === null
      ? null
      : `${reservation.delegationRate}%`
});
