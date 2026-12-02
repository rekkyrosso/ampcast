const {cpSync, writeFileSync} = require('fs');
const {resolve} = require('path');
const {rimrafSync} = require('rimraf');
const argv = require('minimist')(process.argv.slice(2));
const dotenv = require('dotenv');
const {project} = argv;

if (!project) {
    throw Error(`'project' not supplied`)
}

if (project !== 'ampcast-app' && project !== 'ampcast-dev') {
    throw Error(`Project: '${project}' not recognized`)
}

dotenv.config({path: './.env'});

rimrafSync('./www');

cpSync('../app/www', './www', {
    recursive: true,
});

writeFileSync(
    resolve(__dirname, './wrangler.jsonc'),
    JSON.stringify(
        {
            $schema: './node_modules/wrangler/config-schema.json',
            name: project,
            pages_build_output_dir: './www',
            compatibility_date: '2024-10-11',
            vars: {
                SOUNDCLOUD_CLIENT_ID: process.env.SOUNDCLOUD_CLIENT_ID,
            },
        },
        undefined,
        4
    )
);
