import {ShaderToyData} from 'services/visualizer/ampshader/types';
import buffer_a from './buffer_a.frag';
import image from './image.frag';

const magFestStationEvent: ShaderToyData = {
    id: '4llfDs',
    name: '♫ [MAGFest] Station event by patu',
    config: {
        BufferA: {
            code: buffer_a,
            iChannel1: 'music',
        },
        Image: {
            code: image,
            iChannel0: 'BufferA?filter=mipmap',
        },
    },
};

export default magFestStationEvent;
