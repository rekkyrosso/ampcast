import {SetRequired} from 'type-fest';
import DataService from './DataService';
import {ScrobblerId} from './MediaServiceId';

export interface Scrobbler extends SetRequired<DataService, 'scrobble'> {
    readonly id: ScrobblerId;
}

export default Scrobbler;
