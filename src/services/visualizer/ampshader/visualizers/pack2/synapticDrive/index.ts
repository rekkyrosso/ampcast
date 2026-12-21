import {ShaderToyData} from 'services/visualizer/ampshader/types';
import common from './common.frag';
import buffer_a from './buffer_a.frag';
import buffer_b from './buffer_b.frag';
import image from './image.frag';

const synapticDrive: ShaderToyData = {
    id: 'NXcSDf',
    name: 'Synaptic Drive ( audio) by dathor',
    config: {
        Common: common,
        BufferA: {
            code: buffer_a,
            iChannel0: 'BufferB',
        },
        BufferB: {
            code: buffer_b,
            iChannel0: 'music',
        },
        Image: {
            code: image,
            iChannel0: 'BufferA',
        },
    },
};

export default synapticDrive;
