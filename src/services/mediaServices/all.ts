import MediaService from 'types/MediaService';
import airsonic from 'services/subsonic/airsonic';
import ampache from 'services/subsonic/ampache';
import apple from 'services/apple';
import bandcamp from 'services/bandcamp';
import emby from 'services/emby';
import gonic from 'services/subsonic/gonic';
import jellyfin from 'services/jellyfin';
import ibroadcast from 'services/ibroadcast';
import internetRadio from 'services/internetRadio';
import lastfm from 'services/lastfm';
import listenbrainz from 'services/listenbrainz';
import localdb from 'services/localdb';
import mixcloud from 'services/mixcloud';
import navidrome from 'services/navidrome';
import plex from 'services/plex';
import sonosphere from 'services/sonosphere';
import soundcloud from 'services/soundcloud';
import spotify from 'services/spotify';
import subsonic from 'services/subsonic';
import youtube from 'services/youtube';
import {registerServices} from './buildConfig';

const allServices: readonly MediaService[] = [
    apple,
    spotify,
    bandcamp,
    soundcloud,
    mixcloud,
    airsonic,
    ampache,
    emby,
    gonic,
    ibroadcast,
    jellyfin,
    navidrome,
    plex,
    subsonic,
    youtube,
    internetRadio,
    lastfm,
    listenbrainz,
    sonosphere,
    localdb,
];

export const services = registerServices(allServices);
