output "rds_endpoint" {
  description = "RDS instance endpoint"
  value       = aws_db_instance.nexusquant.endpoint
}

output "rds_arn" {
  description = "RDS instance ARN"
  value       = aws_db_instance.nexusquant.arn
}

output "vpc_id" {
  description = "VPC ID"
  value       = aws_vpc.nexusquant.id
}

output "security_group_id" {
  description = "Security group ID"
  value       = aws_security_group.rds.id
}
