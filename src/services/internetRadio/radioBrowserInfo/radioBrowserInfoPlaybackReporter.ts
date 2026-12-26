import PlaybackReporter from 'types/PlaybackReporter';
import radioBrowserInfoApi from './radioBrowserInfoApi';

const radioBrowserInfoPlaybackReporter: PlaybackReporter = {
    match(item) {
        return !!item['radio-browser.info'];
    },

    onStart({currentItem}) {
        const stationId = currentItem['radio-browser.info']?.stationuuid;
        if (stationId) {
            radioBrowserInfoApi.reportClick(stationId);
        }
    },
};

export default radioBrowserInfoPlaybackReporter;
