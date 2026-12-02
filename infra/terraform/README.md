# Terraform

Infrastructure as code for CloudOps. The current baseline is intentionally small: it creates the ECR repositories and CloudWatch log groups that the deployment pipeline needs. VPC, ECS, RDS, ALB, IAM, and Secrets Manager modules are added in Phase 6 of the [delivery roadmap](../../../docs/ARCHITECTURE.md#16-delivery-roadmap).

## Layout

```text
infra/terraform/
├── envs/
│   └── dev/
│       ├── versions.tf
│       ├── providers.tf
│       ├── variables.tf
│       ├── locals.tf
│       ├── main.tf
│       ├── outputs.tf
│       └── terraform.tfvars.example
└── README.md
```

Each environment has its own directory, state file, and variables. Do not share a state file between environments.

## Remote state

Shared environments require remote state. Before the first apply:

1. Create an S3 bucket for state with versioning and encryption enabled.
2. Create a DynamoDB table with `LockID` as the partition key for state locking.
3. Uncomment and configure the `backend "s3"` block in `envs/dev/versions.tf`.
4. Run `terraform init -migrate-state`.

Do not commit `.tfstate`, `.tfstate.backup`, `.terraform/`, or real `.tfvars` files. The repository `.gitignore` already excludes them.

## Usage

```bash
cd infra/terraform/envs/dev
cp terraform.tfvars.example terraform.tfvars   # optional; defaults are usable for dev
terraform init
terraform fmt -check -recursive
terraform validate
terraform plan
terraform apply
```

From the repository root:

```bash
make infra-fmt
make infra-validate
```

`make infra-validate` runs `init -backend=false`, so it does not need AWS credentials or remote state.

## Conventions

- Pin Terraform and provider versions.
- Use `default_tags` for project, environment, and ownership metadata.
- Tag every taggable resource through the provider defaults or explicit `tags`.
- No secrets in HCL or `.tfvars`; load runtime secrets from AWS Secrets Manager.
- Run `terraform plan` and review it before every apply.
- Production applies require a reviewed pull request and a GitHub Environment approval.
