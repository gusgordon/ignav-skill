# llms-install.md

Ignav Flights is a hosted MCP server for airport lookup, cash fares, award flights, flexible dates and booking links via Streamable HTTP at `https://ignav.com/mcp`.

- **OAuth (recommended)**: Compatible cloud clients discover Ignav's OAuth metadata and open the Ignav sign-in flow automatically.
- **API key**: Other clients can use an Ignav API key as a bearer token. [Sign up](https://ignav.com/signup) and view your key on the [dashboard](https://ignav.com/dashboard).

**OAuth JSON config example:**

```json
{
  "mcpServers": {
    "ignav": {
      "url": "https://ignav.com/mcp"
    }
  }
}
```

**API Key JSON config example:**

```json
{
  "mcpServers": {
    "ignav": {
      "url": "https://ignav.com/mcp",
      "headers": {
        "Authorization": "Bearer YOUR_API_KEY"
      }
    }
  }
}
```

- **MCP docs**: [ignav.com/docs/mcp](https://ignav.com/docs/mcp)
- **REST docs**: [ignav.com/docs](https://ignav.com/docs)
- **Source/examples**: [github.com/gusgordon/ignav-skill](https://github.com/gusgordon/ignav-skill)
