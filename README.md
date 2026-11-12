# crc-viz

A shared library of reusable data visualization components for Risk Thinking AI products.

Components are grouped by type, and consumers import only what they use, so unused code stays out of their bundles. Maps are available today; charts are planned next.

## Development

```bash
npm install
npm run storybook
```

Storybook runs at http://localhost:6006.

Chromatic publishes the Storybook on pull requests and on `main`, and comments the preview URL on the pull request. Add `CHROMATIC_PROJECT_TOKEN` as a repository secret before the workflow can publish.

## Release

Utilize the following steps in conjunction with the release GitHub Actions workflows to make releases. Since this repository is a single package, commands are run at the root without workspace flags.

- Run the [`npm --no-git-tag-version version <patch|minor|major>` command](https://docs.npmjs.com/cli/v8/commands/npm-version). Examples (suppose the current version is `0.0.0`):
    - For a patch pre-release, running `npm --no-git-tag-version version prepatch --preid alpha` updates the version in `package.json` to `0.0.1-alpha.0`.
    - For a stable patch release, running `npm --no-git-tag-version version patch` updates the version in `package.json` to `0.0.1`.
    - Note: run the command with `--no-git-tag-version` to avoid creating a local git tag.
    - Note: for minor and major, the corresponding pre-release subcommands are `preminor` and `premajor`.
- Commit the version change with a message `version: bump to <new version>` or simply `version: <new version>`.
- `git push` to persist the version change commit to its PR branch.
- After the PR branch is merged to `main`, use GitHub Release from the remote repository to cut a release along with creating a git tag with the naming convention `v<new version>` (e.g. `v0.0.1` or `v0.0.1-alpha.0`).
- Pushing the tag runs the [Release workflow](.github/workflows/release.yml), which publishes to npm using [trusted publishing](https://docs.npmjs.com/trusted-publishers) (no token). Pre-release versions are published under their own dist-tag (`0.0.1-alpha.0` goes to `alpha`), stable versions to `latest`. The tag must match the `package.json` version.


