const {resolve} = require('path');
const webpack = require('webpack');
const dotenv = require('dotenv');
const DiagnosticsPlugin = require('diagnostics-webpack-plugin');
const MiniCssExtractPlugin = require('mini-css-extract-plugin');
const CopyPlugin = require('copy-webpack-plugin');
const packageJson = require('./package.json');
const {rimrafSync} = require('rimraf');

module.exports = (args) => {
    const {mode = 'production', target = 'pwa'} = args;
    const __dev__ = mode === 'development';
    const wwwDir = resolve(__dirname, __dev__ ? 'www-dev' : 'app/www');
    const versionDir = `${wwwDir}/v${packageJson.version}`;
    const libDir = `${versionDir}/lib`;

    // .env
    const hasServerEnv = __dev__ || target === 'docker';
    if (!hasServerEnv) {
        // Use a local `.env` file (if it exists) associated with the target environment.
        dotenv.config({path: `./.env.${target}`});
    }
    const env = process.env;

    // icecast-metadata-player libs.
    const icecastPlayerPath =
        './node_modules/icecast-metadata-player/build/icecast-metadata-player';
    const icecastPlayerVersion = '1.17.15';
    const icecastPlayer = `${icecastPlayerPath}-${icecastPlayerVersion}`;

    if (__dev__) {
        rimrafSync(wwwDir);
    } else {
        rimrafSync(versionDir);
        rimrafSync(`${wwwDir}/service-worker-v2.js`);
    }

    const encodeString = (string) => {
        const encoder = new TextEncoder();
        return encoder.encode(string).join(',');
    };

    const getEnv = (key) => {
        if (hasServerEnv) {
            return `'%${key}%'`;
        } else {
            return `'${encodeString(env[key] || '')}'`;
        }
    };

    const getPersonalMediaServers = () => {
        if (hasServerEnv) {
            return `'%PERSONAL_MEDIA_SERVERS%'`;
        } else {
            return `'${encodeString('{}')}'`;
        }
    };

    return {
        mode,
        entry: {
            'lib/music-metadata': 'music-metadata',
            'lib/unidecode': 'unidecode',
            'lib/vendors': [
                '@ctrl/tinycolor',
                'colorjs.io',
                'colorthief',
                'd3-array',
                'd3-interpolate',
                'd3-scale',
                'detect-browser',
                'dexie',
                'jsfft',
                'icecast-metadata-js/src/IcecastReadableStream',
                'is-electron',
                'md5',
                'minisearch',
                'nanoid',
                'react',
                'react-dom/client',
                'react-error-boundary',
                'rxjs',
                'semver/functions/coerce',
                'semver/functions/gte',
                'string-score',
                'youtube-player',
            ],
            bundle: {
                import: './src/index.tsx',
                dependOn: ['lib/unidecode', 'lib/vendors'],
            },
            'lib/media-services': {
                import: './src/services/mediaServices/all.ts',
                dependOn: ['bundle'],
            },
            'lib/visualizers': {
                import: './src/services/visualizer/visualizers.ts',
                dependOn: ['bundle'],
            },
        },
        output: {
            chunkFilename: 'lib/[name].js',
            path: versionDir,
            allowOutside: true,
        },
        optimization: {
            runtimeChunk: 'single',
            splitChunks: {
                cacheGroups: {
                    // Concatenate CSS output into one file.
                    // The order is dependent on the order of the JS imports above.
                    styles: {
                        name: 'styles',
                        type: 'css/mini-extract',
                        chunks: 'all',
                        enforce: true,
                    },
                    // Prevent imported libraries from splitting.
                    'lib/music-metadata': {
                        name: 'lib/music-metadata',
                        test: /[\\/]node_modules[\\/](music\-metadata|(win\-guid))[\\/]/,
                        chunks: 'all',
                        enforce: true,
                    },
                },
            },
        },
        module: {
            rules: [
                {
                    test: /\.tsx?$/,
                    use: 'ts-loader',
                    exclude: /node_modules/,
                },
                {
                    test: /\.s?css$/,
                    use: [
                        MiniCssExtractPlugin.loader,
                        {
                            loader: 'css-loader',
                        },
                        {
                            loader: 'postcss-loader',
                        },
                        {
                            loader: 'sass-loader',
                        },
                    ],
                    exclude: /node_modules/,
                },
                {
                    test: /\.frag$/,
                    type: 'asset/source',
                    exclude: /node_modules/,
                },
            ],
        },
        plugins: [
            new DiagnosticsPlugin({
                checks: [{use: 'eslint', extensions: ['tsx', 'ts'], threads: false}],
            }),
            new MiniCssExtractPlugin({
                filename: 'bundle.css',
            }),
            new webpack.DefinePlugin({
                __dev__,
                __target__: JSON.stringify(target),
                __app_name__: JSON.stringify(packageJson.name || ''),
                __app_version__: JSON.stringify(packageJson.version || ''),
                __app_contact__: JSON.stringify(packageJson.author.email || ''),
                __am_dev_token__: getEnv('APPLE_MUSIC_DEV_TOKEN'),
                __ib_client_id__: getEnv('IBROADCAST_CLIENT_ID'),
                __lf_api_key__: getEnv('LASTFM_API_KEY'),
                __lf_api_secret__: getEnv('LASTFM_API_SECRET'),
                __maloja_api_key__: getEnv('MALOJA_API_KEY'),
                __maloja_host__: getEnv('MALOJA_HOST'),
                __sc_client_id__: getEnv('SOUNDCLOUD_CLIENT_ID'),
                __sp_client_id__: getEnv('SPOTIFY_CLIENT_ID'),
                __yt_client_id__: getEnv('GOOGLE_CLIENT_ID'),
                __enabled_services__: getEnv('ENABLED_SERVICES'),
                __disabled_services__: getEnv('DISABLED_SERVICES'),
                __startup_services__: getEnv('STARTUP_SERVICES'),
                __personal_media_servers__: getPersonalMediaServers(),
                __icecast_player_version__: JSON.stringify(icecastPlayerVersion),
            }),
            new CopyPlugin({
                patterns: [
                    {
                        from: './src/html/index.html',
                        to: wwwDir,
                        transform(content) {
                            return String(content).replace(/%version%/g, `v${packageJson.version}`);
                        },
                    },
                    {
                        from: './src/services/visualizer/ampshader/texture',
                        to: `${libDir}/ampshader/texture`,
                    },
                    {
                        from: './src/services/visualizer/ampshader/cubemap',
                        to: `${libDir}/ampshader/cubemap`,
                    },
                    {
                        from: `${icecastPlayer}.main.min.js`,
                        to: libDir,
                    },
                    {
                        from: `${icecastPlayer}.mediasource.min.js`,
                        to: libDir,
                    },
                    {
                        from: `${icecastPlayer}.synaudio.min.js`,
                        to: libDir,
                    },
                ],
            }),
            __dev__ || target === 'electron'
                ? undefined
                : new CopyPlugin({
                      patterns: [
                          {
                              from: './src/service-worker-v2.js',
                              to: wwwDir,
                              transform(content) {
                                  return String(content)
                                      .replace('%appName%', packageJson.name)
                                      .replace('%appVersion%', packageJson.version)
                                      .replace('%timeStamp%', Date.now());
                              },
                          },
                      ],
                  }),
            ,
        ],
        resolve: {
            alias: {
                components: resolve(__dirname, 'src/components/'),
                hooks: resolve(__dirname, 'src/hooks/'),
                services: resolve(__dirname, 'src/services/'),
                styles: resolve(__dirname, 'src/styles/'),
                types: resolve(__dirname, 'src/types/'),
                utils: resolve(__dirname, 'src/utils/'),
            },
            extensions: ['.tsx', '.ts', '.js'],
        },
        stats: {
            builtAt: true,
        },
    };
};
