import useObservable from 'hooks/useObservable';
import malojaSettings, {MalojaCredentials} from '../malojaSettings';

export default function useCredentials(): MalojaCredentials {
    return useObservable(malojaSettings.observeCredentials, malojaSettings.getCredentials());
}
