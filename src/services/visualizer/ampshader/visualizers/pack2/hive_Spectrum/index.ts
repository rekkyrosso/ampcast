import {ShaderToyData} from 'services/visualizer/ampshader/types';
import buffer_a from './buffer_a.frag';
import image from './image.frag';

const hive_Spectrum: ShaderToyData = {
    id: 'NfdXDf',
    name: 'Hive_Spectrum by 42n4',
    opaque: true,
    config: {
        BufferA: {
            code: buffer_a,
            iChannel0: 'music',
            iChannel1: 'BufferA',
        },
        Image: {
            code: image,
            iChannel1: 'BufferA',
        },
    },
};

export default hive_Spectrum;
