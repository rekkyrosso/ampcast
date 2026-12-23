import BuildConfig from 'types/BuildConfig';
import MediaService from 'types/MediaService';
import MediaServiceId, {PersonalMediaServiceId} from 'types/MediaServiceId';
import PersonalMediaService from 'types/PersonalMediaService';
import {Logger, decode, partition} from 'utils';

const logger = new Logger('buildConfig');

const enabledServices: string[] = [];
const startupServices: string[] = [];
const personalMediaServers: Partial<
    Record<
        PersonalMediaServiceId,
        {
            readonly host: string;
            readonly hasProxyLogin: boolean;
            readonly locked: boolean;
        }
    >
> = {};

const buildConfig: BuildConfig = {
    getServerHost,
    hasProxyLogin,
    isStartupService,
    isServiceDisabled,
};

export default buildConfig;

export const am_dev_token = decode(__am_dev_token__);
export const ib_client_id = decode(__ib_client_id__);
export const lf_api_key = decode(__lf_api_key__);
export const lf_api_secret = decode(__lf_api_secret__);
export const maloja_api_key = decode(__maloja_api_key__);
export const maloja_host = decode(__maloja_host__);
export const sc_client_id = decode(__sc_client_id__);
export const sp_client_id = decode(__sp_client_id__);
export const yt_client_id = decode(__yt_client_id__);

export function registerServices(services: readonly MediaService[]): readonly MediaService[] {
    try {
        enabledServices.push(...(decode(__enabled_services__).match(/[^\s,]+/g) || []));
        startupServices.push(...(decode(__startup_services__).match(/[^\s,]+/g) || []));
        Object.assign(personalMediaServers, JSON.parse(decode(__personal_media_servers__)));
        if (enabledServices.length === 0) {
            const disabledServices: string[] =
                decode(__disabled_services__).match(/[^\s,]+/g) || [];
            if (disabledServices.length === 0) {
                return services;
            }
            enabledServices.push(
                ...services
                    .map((service) => service.id)
                    .filter((id) => !disabledServices.includes(id))
            );
        }
        const [enabled, disabled] = partition(services, (service) =>
            enabledServices.includes(service.id)
        );
        if (enabled.length === 0) {
            enabledServices.length = 0;
        }
        return enabled.concat(disabled);
    } catch (err) {
        logger.error(err);
        return services;
    }
}

export function getServerHost(service: PersonalMediaService | PersonalMediaServiceId): string {
    const serviceId: PersonalMediaServiceId = typeof service === 'string' ? service : service.id;
    return personalMediaServers[serviceId]?.host || '';
}

export function hasProxyLogin(service: PersonalMediaService | PersonalMediaServiceId): boolean {
    const serviceId: PersonalMediaServiceId = typeof service === 'string' ? service : service.id;
    return personalMediaServers[serviceId]?.hasProxyLogin || false;
}

export function isServerLocked(service: PersonalMediaService | PersonalMediaServiceId): boolean {
    const serviceId: PersonalMediaServiceId = typeof service === 'string' ? service : service.id;
    return personalMediaServers[serviceId]?.locked || false;
}

export function isStartupService(service: MediaService | MediaServiceId): boolean {
    const serviceId: MediaServiceId = typeof service === 'string' ? service : service.id;
    return !isServiceDisabled(serviceId) && startupServices.includes(serviceId);
}

export function isServiceDisabled(service: MediaService | MediaServiceId): boolean {
    const serviceId: MediaServiceId = typeof service === 'string' ? service : service.id;
    return (
        serviceId !== 'localdb' &&
        enabledServices.length !== 0 &&
        !enabledServices.includes(serviceId) &&
        localStorage.getItem(`ampcast/${serviceId}/enabled`) !== 'true'
    );
}
