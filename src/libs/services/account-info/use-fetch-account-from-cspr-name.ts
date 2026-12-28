import { useQuery } from '@tanstack/react-query';
import { useSelector } from 'react-redux';

import { selectActiveNetworkSetting } from '@background/redux/settings/selectors';

import { getAccountFromCsprNameQueryOptions } from './account-from-cspr-name-query';

export const useFetchAccountFromCsprName = (csprName: string) => {
  const network = useSelector(selectActiveNetworkSetting);

  const { data: accountInfo, isFetching: isLoading } = useQuery(
    getAccountFromCsprNameQueryOptions(csprName, network)
  );

  return { accountInfo, isLoading };
};
