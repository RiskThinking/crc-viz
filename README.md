# rtai-viz

One package. `maps/` is the first tree-shaken folder. `charts/` and `table/` come later.

```bash
npm install
npm run storybook
```

Storybook runs at http://localhost:6006.

Chromatic publishes the Storybook on pull requests and on `main`, and comments the preview URL on the pull request. Add `CHROMATIC_PROJECT_TOKEN` as a repository secret before the workflow can publish.
