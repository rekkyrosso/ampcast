import MediaService from 'types/MediaService';
import airsonic from 'services/subsonic/airsonic';
import ampache from 'services/subsonic/ampache';
import apple from 'services/apple';
import bandcamp from 'services/bandcamp';
import emby from 'services/emby';
import gonic from 'services/subsonic/gonic';
import ibroadcast from 'services/ibroadcast';
import internetRadio from 'services/internetRadio';
import koito from 'services/koito';
import jellyfin from 'services/jellyfin';
import lastfm from 'services/lastfm';
import listenbrainz from 'services/listenbrainz';
import localdb from 'services/localdb';
import maloja from 'services/maloja';
import mixcloud from 'services/mixcloud';
import navidrome from 'services/navidrome';
import plex from 'services/plex';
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
    koito,
    maloja,
    localdb,
];

export const services = registerServices(allServices);
