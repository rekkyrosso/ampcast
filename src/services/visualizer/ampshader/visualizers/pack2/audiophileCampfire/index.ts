import {ShaderToyData} from 'services/visualizer/ampshader/types';
import common from './common.frag';
import buffer_a from './buffer_a.frag';
import image from './image.frag';

const audiophileCampfire: ShaderToyData = {
    id: 'NXXSWH',
    name: 'Audiophile campfire at night by ArthurTent',
    cpuHeavy: true,
    config: {
        Common: common,
        BufferA: {
            code: buffer_a,
            iChannel0: 'BufferA',
            iChannel1: 'texture/organic-4',
            iChannel2: 'texture/lichen',
            iChannel3: 'music',
        },
        Image: {
            code: image,
            iChannel1: 'BufferA?filter=mipmap',
        },
    },
};

export default audiophileCampfire;
