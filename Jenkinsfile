pipeline {
    agent any

    environment {
        // Ganti "yourdockerhub" dengan username Docker Hub kelompok (Minggu ke-2)
        IMAGE        = 'yourdockerhub/ruangkita'
        TAG          = "${env.BUILD_NUMBER}"
        APP_NAME     = 'ruangkita-app'
        HEALTH_URL   = 'http://localhost:8000/health'
        // Variabel internal untuk mekanisme auto-rollback K10
        PREVIOUS_TAG = ''
        DEPLOY_DONE  = 'false'
    }

    stages {
        stage('Checkout') {
            steps {
                checkout scm
                sh 'git log -1 --oneline'
            }
        }

        stage('Test') {
            steps {
                sh "docker build --target test -t ${IMAGE}:test ."
            }
        }

        stage('Build Image') {
            steps {
                sh """
                    docker build \
                        --target production \
                        --build-arg APP_VERSION=${TAG} \
                        -t ${IMAGE}:${TAG} \
                        -t ${IMAGE}:latest \
                        .
                """
            }
        }

        stage('Push Image') {
            steps {
                withCredentials([usernamePassword(
                    credentialsId: 'dockerhub-credentials',
                    usernameVariable: 'DOCKER_USER',
                    passwordVariable: 'DOCKER_PASS'
                )]) {
                    sh '''
                        echo "$DOCKER_PASS" | docker login -u "$DOCKER_USER" --password-stdin
                        docker push "${IMAGE}:${TAG}"
                        docker push "${IMAGE}:latest"
                    '''
                }
            }
        }

        stage('Deploy') {
            steps {
                withCredentials([file(credentialsId: 'ruangkita-env', variable: 'ENV_FILE')]) {
                    script {
                        // Catat tag image yang sedang berjalan sebelum deploy (Tantangan DevOps K10)
                        def currentImage = sh(
                            script: "docker inspect --format='{{.Config.Image}}' ${APP_NAME} 2>/dev/null || true",
                            returnStdout: true
                        ).trim()

                        if (currentImage && currentImage.contains(':')) {
                            env.PREVIOUS_TAG = currentImage.tokenize(':').last()
                        } else {
                            env.PREVIOUS_TAG = ''
                        }

                        echo "Current running image before deploy: ${currentImage ?: 'none'}"
                        echo "Recorded PREVIOUS_TAG for rollback: ${env.PREVIOUS_TAG ?: 'none'}"

                        env.DEPLOY_DONE = 'true'

                        sh '''
                            cp "$ENV_FILE" .env
                            DOCKER_IMAGE="${IMAGE}" IMAGE_TAG="${TAG}" APP_VERSION="${TAG}" docker compose pull app
                            DOCKER_IMAGE="${IMAGE}" IMAGE_TAG="${TAG}" APP_VERSION="${TAG}" docker compose up -d
                        '''
                    }
                }
            }
        }

        stage('Smoke Test') {
            steps {
                sh '''
                    echo "Running smoke test against ${HEALTH_URL}..."
                    attempt=1
                    max_attempts=10
                    while [ "$attempt" -le "$max_attempts" ]; do
                        if curl -fsS "${HEALTH_URL}"; then
                            echo ""
                            echo "Smoke test PASSED on attempt ${attempt}."
                            exit 0
                        fi
                        echo "Attempt ${attempt}/${max_attempts} failed. Waiting 3s..."
                        attempt=$((attempt + 1))
                        sleep 3
                    done
                    echo "Smoke test FAILED: ${HEALTH_URL} did not return HTTP 200."
                    exit 1
                '''
            }
        }
    }

    post {
        success {
            echo "Pipeline SUKSES: ${IMAGE}:${TAG} ter-deploy dan /health merespons 200 OK."
        }
        failure {
            script {
                echo "Pipeline GAGAL: periksa stage yang merah di Stage View."

                // Auto-rollback K10: hanya berjalan jika kegagalan terjadi setelah tahap Deploy dimulai
                if (env.DEPLOY_DONE == 'true' && env.PREVIOUS_TAG?.trim() && env.PREVIOUS_TAG != env.TAG) {
                    echo "AUTO-ROLLBACK K10: Mengembalikan container ke image tag sebelumnya (${IMAGE}:${env.PREVIOUS_TAG})..."
                    withCredentials([file(credentialsId: 'ruangkita-env', variable: 'ENV_FILE')]) {
                        sh '''
                            cp "$ENV_FILE" .env
                            DOCKER_IMAGE="${IMAGE}" IMAGE_TAG="${PREVIOUS_TAG}" APP_VERSION="${PREVIOUS_TAG}" docker compose pull app
                            DOCKER_IMAGE="${IMAGE}" IMAGE_TAG="${PREVIOUS_TAG}" APP_VERSION="${PREVIOUS_TAG}" docker compose up -d
                            sleep 10
                            echo "Verifying /health after rollback:"
                            curl -fsS "${HEALTH_URL}"
                            echo ""
                            echo "AUTO-ROLLBACK SUKSES: Aplikasi kembali ke tag ${PREVIOUS_TAG}."
                        '''
                    }
                } else if (env.DEPLOY_DONE == 'true') {
                    echo "AUTO-ROLLBACK dilewati: tidak ada PREVIOUS_TAG valid sebelum deploy ini."
                } else {
                    echo "Deploy belum dijalankan (gagal sebelum stage Deploy). Container lama tetap berjalan."
                }
            }
        }
        always {
            sh 'rm -f .env && docker logout || true'
        }
    }
}
