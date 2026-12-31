import {ShaderToyData} from 'services/visualizer/ampshader/types';
import image from './image.frag';

const spectrumDotMatrix: ShaderToyData = {
    id: 'fcSGDD',
    name: 'Spectrum Dot Matrix by QuantizedVision',
    config: {
        Image: {
            code: image,
            iChannel0: 'music',
        },
    },
};

export default spectrumDotMatrix;
