import VisualizerProvider from 'types/VisualizerProvider';
import {AmpShaderVisualizer} from 'types/Visualizer';
import AmpShaderController from './AmpShaderController';
import {getVisualizers, observeVisualizers} from './visualizers';
import AmpshaderSettings from './components/AmpshaderSettings';
import './ampshader.scss';

const ampshader: VisualizerProvider<AmpShaderVisualizer> = {
    id: 'ampshader',
    name: 'ampshader',
    get visualizers() {
        return getVisualizers();
    },
    Components: {
        Settings: AmpshaderSettings,
    },
    observeVisualizers,
    createPlayer(audio) {
        if (!this.player) {
            (this as any).player = new AmpShaderController(audio);
        }
        return this.player!;
    },
};

export default ampshader;
